<?php

namespace App\Domains\Members;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Governance\AuditService;
use App\Models\LocationUnit;
use App\Models\Member;
use App\Models\MemberCard;
use App\Models\MemberIdentifier;
use App\Models\MembershipReview;
use App\Models\MembershipStatusHistory;
use App\Models\SystemSetting;
use App\Models\User;
use App\Support\CryptoVault;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

final class MemberService
{
    /**
     * Registers a draft or submitted member record with strict scope, parent-child location,
     * privacy-gate, encryption, and keyed-HMAC duplicate-signal checks.
     *
     * @return array{member: Member, duplicate_flagged: bool}
     */
    public function register(User $actor, array $input): array
    {
        ScopeGuard::requirePermission($actor, 'members.create', 'members');

        // OD-03 Gate: Reject NIN while disabled
        $ninEnabled = (bool) SystemSetting::getValue('nin_collection_enabled', config('agcn.nin_collection_enabled', false));
        if (! empty($input['nin']) && ! $ninEnabled) {
            throw ValidationException::withMessages([
                'nin' => ['NIN collection is disabled pending DPIA and privacy/legal approval (OD-03).'],
            ]);
        }

        /** @var LocationUnit|null $lga */
        $lga = LocationUnit::query()->where('id', $input['lga_id'])->where('unit_type', 'lga')->first();
        /** @var LocationUnit|null $ward */
        $ward = LocationUnit::query()->where('id', $input['ward_id'])->where('unit_type', 'ward')->first();
        /** @var LocationUnit|null $pu */
        $pu = LocationUnit::query()->where('id', $input['pu_id'])->where('unit_type', 'pu')->first();

        if (! $lga || ! $ward || ! $pu || $ward->parent_id !== $lga->id || $pu->parent_id !== $ward->id) {
            throw ValidationException::withMessages([
                'pu_id' => ['Invalid parent-child location relationship between LGA, Ward, and Polling Unit (FR-10).'],
            ]);
        }

        if ($pu->verification_status !== 'verified') {
            throw ValidationException::withMessages([
                'pu_id' => ["Polling Unit {$pu->code} is pending official INEC source verification (OD-07) and cannot accept live registrations."],
            ]);
        }

        ScopeGuard::assertUnitInScope($actor, $pu, 'members.create');

        $submitImmediately = (bool) ($input['submit_immediately'] ?? true);
        if ($submitImmediately && empty($input['privacy_notice_accepted'])) {
            throw ValidationException::withMessages([
                'privacy_notice_accepted' => ['Privacy collection notice acknowledgment is required before submission.'],
            ]);
        }

        return DB::transaction(function () use ($actor, $input, $lga, $ward, $pu, $submitImmediately, $ninEnabled) {
            do {
                $publicId = CryptoVault::opaqueCode('AGCN', 8);
            } while (Member::query()->where('public_member_id', $publicId)->exists());

            $initialStatus = $submitImmediately ? 'submitted' : 'draft';

            $member = Member::query()->create([
                'public_member_id' => $publicId,
                'full_name' => preg_replace('/\s+/', ' ', trim((string) $input['full_name'])) ?? '',
                'phone' => ! empty($input['phone']) ? trim((string) $input['phone']) : null,
                'email' => ! empty($input['email']) ? strtolower(trim((string) $input['email'])) : null,
                'encrypted_dob' => CryptoVault::encryptField($input['dob'] ?? null),
                'encrypted_address' => CryptoVault::encryptField($input['address'] ?? null),
                'status' => $initialStatus,
                'state_id' => $pu->state_id,
                'lga_id' => $lga->id,
                'ward_id' => $ward->id,
                'pu_id' => $pu->id,
                'privacy_notice_accepted_at' => ! empty($input['privacy_notice_accepted']) ? now() : null,
                'created_by_user_id' => $actor->id,
                'submitted_by_user_id' => $submitImmediately ? $actor->id : null,
                'version' => 1,
            ]);

            MembershipStatusHistory::query()->create([
                'member_id' => $member->id,
                'from_status' => null,
                'to_status' => $initialStatus,
                'actor_user_id' => $actor->id,
                'reason' => $submitImmediately ? 'Initial registration submitted' : 'Draft saved',
                'created_at' => now(),
            ]);

            $identifiersToStore = [];
            if (! empty($input['vin'])) {
                $identifiersToStore['vin'] = (string) $input['vin'];
            }
            if (! empty($input['party_membership_id'])) {
                $identifiersToStore['party_membership_id'] = (string) $input['party_membership_id'];
            }
            if (! empty($input['phone'])) {
                $identifiersToStore['phone_norm'] = (string) $input['phone'];
            }
            if ($ninEnabled && ! empty($input['nin'])) {
                $identifiersToStore['nin'] = (string) $input['nin'];
            }

            $duplicateMatch = null;
            $matchSignal = null;
            $maskedSignal = null;

            foreach ($identifiersToStore as $type => $rawVal) {
                $blind = CryptoVault::blindIndex($type, $rawVal);
                $masked = CryptoVault::maskIdentifier($rawVal);

                $existing = MemberIdentifier::query()
                    ->where('identifier_type', $type)
                    ->where('blind_index', $blind)
                    ->where('member_id', '!=', $member->id)
                    ->first();

                if ($existing && ! $duplicateMatch) {
                    $duplicateMatch = Member::query()->find($existing->member_id);
                    $matchSignal = "exact_hmac_{$type}";
                    $maskedSignal = $masked;
                }

                MemberIdentifier::query()->create([
                    'member_id' => $member->id,
                    'identifier_type' => $type,
                    'ciphertext' => (string) CryptoVault::encryptField($rawVal),
                    'blind_index' => $blind,
                    'masked_value' => $masked,
                    'key_version' => (string) config('agcn.identifier_hmac_key_version', 'v1'),
                ]);
            }

            // Secondary less-intrusive signal: identical normalized full name in same Ward
            if (! $duplicateMatch) {
                $sameWardName = Member::query()
                    ->where('ward_id', $ward->id)
                    ->where('id', '!=', $member->id)
                    ->whereRaw('LOWER(full_name) = ?', [strtolower($member->full_name)])
                    ->first();

                if ($sameWardName) {
                    $duplicateMatch = $sameWardName;
                    $matchSignal = 'possible_same_ward_fullname';
                    $maskedSignal = $sameWardName->public_member_id;
                }
            }

            if ($submitImmediately) {
                MembershipReview::query()->create([
                    'member_id' => $member->id,
                    'candidate_member_id' => $duplicateMatch?->id,
                    'review_type' => $duplicateMatch ? 'duplicate_match' : 'initial_approval',
                    'status' => 'pending',
                    'match_signal' => $matchSignal,
                    'masked_identifier' => $maskedSignal,
                    'submitted_by_user_id' => $actor->id,
                ]);
            }

            AuditService::record(
                action: $duplicateMatch ? 'member.submitted_with_duplicate_signal' : 'member.registered',
                entityType: 'member',
                entityId: $member->public_member_id,
                actor: $actor,
                reason: $submitImmediately ? 'Submitted for review' : 'Saved draft',
                metadata: [
                    'status' => $initialStatus,
                    'pu_code' => $pu->code,
                    'duplicate_signal' => $matchSignal,
                ],
                scopeType: 'pu',
                scopeUnitId: $pu->id,
            );

            return [
                'member' => $member->fresh(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position', 'activeCard']),
                'duplicate_flagged' => (bool) $duplicateMatch,
            ];
        });
    }

    public function decideReview(User $reviewer, MembershipReview $review, string $decision, string $reason): MembershipReview
    {
        ScopeGuard::requirePermission($reviewer, 'reviews.decide', 'reviews');
        if ($review->review_type === 'duplicate_match') {
            ScopeGuard::requirePermission($reviewer, 'duplicates.review', 'duplicates');
        }

        $member = Member::query()->with('pollingUnit')->findOrFail($review->member_id);
        ScopeGuard::assertUnitInScope($reviewer, $member->pollingUnit, 'reviews.decide');

        if ($review->status !== 'pending') {
            throw ValidationException::withMessages([
                'decision' => ['This review item has already been decided and cannot be silently overwritten.'],
            ]);
        }

        // Strict Separation of Duties: Registrar / submitter cannot approve own record (FR-07)
        if ($review->submitted_by_user_id === $reviewer->id || $member->created_by_user_id === $reviewer->id) {
            AuditService::record(
                action: 'review.self_approval_blocked',
                entityType: 'membership_review',
                entityId: $review->id,
                actor: $reviewer,
                reason: 'Blocked self-approval attempt on own member submission',
                outcome: 'denied'
            );
            throw new AccessDeniedHttpException('Separation of duties: you cannot approve or decide a record you created or submitted.');
        }

        return DB::transaction(function () use ($reviewer, $review, $member, $decision, $reason) {
            $newMemberStatus = match ($decision) {
                'approved' => 'active',
                'returned_for_correction' => 'needs_correction',
                'rejected' => 'rejected',
                default => throw ValidationException::withMessages(['decision' => ['Invalid review decision.']]),
            };

            $oldStatus = $member->status;
            $member->update([
                'status' => $newMemberStatus,
                'approved_by_user_id' => $decision === 'approved' ? $reviewer->id : $member->approved_by_user_id,
                'approved_at' => $decision === 'approved' ? now() : $member->approved_at,
                'version' => $member->version + 1,
            ]);

            MembershipStatusHistory::query()->create([
                'member_id' => $member->id,
                'from_status' => $oldStatus,
                'to_status' => $newMemberStatus,
                'actor_user_id' => $reviewer->id,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            $review->update([
                'status' => $decision,
                'reviewed_by_user_id' => $reviewer->id,
                'decision_reason' => $reason,
                'reviewed_at' => now(),
            ]);

            AuditService::record(
                action: "member.review_{$decision}",
                entityType: 'member',
                entityId: $member->public_member_id,
                actor: $reviewer,
                reason: $reason,
                metadata: [
                    'review_id' => $review->id,
                    'review_type' => $review->review_type,
                    'new_status' => $newMemberStatus,
                ],
                scopeType: 'pu',
                scopeUnitId: $member->pu_id,
            );

            return $review->fresh();
        });
    }

    public function changeStatus(User $actor, Member $member, string $toStatus, string $reason): Member
    {
        ScopeGuard::requirePermission($actor, 'reviews.decide', 'members.status');
        $member->loadMissing('pollingUnit');
        ScopeGuard::assertUnitInScope($actor, $member->pollingUnit, 'members.status');

        return DB::transaction(function () use ($actor, $member, $toStatus, $reason) {
            $oldStatus = $member->status;
            $member->update([
                'status' => $toStatus,
                'version' => $member->version + 1,
            ]);

            MembershipStatusHistory::query()->create([
                'member_id' => $member->id,
                'from_status' => $oldStatus,
                'to_status' => $toStatus,
                'actor_user_id' => $actor->id,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            // Suspending, expiring, or archiving a member invalidates active cards immediately
            if (in_array($toStatus, ['suspended', 'expired', 'withdrawn_archived', 'rejected'], true)) {
                $activeCards = MemberCard::query()
                    ->where('member_id', $member->id)
                    ->where('status', 'active')
                    ->get();
                foreach ($activeCards as $card) {
                    $card->update([
                        'status' => 'revoked',
                        'revoked_by_user_id' => $actor->id,
                        'revoked_at' => now(),
                        'revoked_reason' => "Membership status changed to {$toStatus}: {$reason}",
                    ]);
                    $card->verificationToken()->update([
                        'is_active' => false,
                        'revoked_at' => now(),
                    ]);
                }
            }

            AuditService::record(
                action: 'member.status_changed',
                entityType: 'member',
                entityId: $member->public_member_id,
                actor: $actor,
                reason: $reason,
                metadata: ['from' => $oldStatus, 'to' => $toStatus],
                scopeType: 'pu',
                scopeUnitId: $member->pu_id,
            );

            return $member->fresh();
        });
    }
}
