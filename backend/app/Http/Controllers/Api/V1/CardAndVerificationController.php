<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Cards\CardService;
use App\Domains\Governance\AuditService;
use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\MemberCard;
use App\Models\User;
use App\Support\CryptoVault;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CardAndVerificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'cards.view', 'cards');

        $cards = MemberCard::query()
            ->with(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken'])
            ->whereHas('member', function ($mq) use ($user) {
                ScopeGuard::applyScope($mq, $user);
            })
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        return response()->json([
            'data' => $cards->map(fn (MemberCard $c) => self::serializeCard($c))->values(),
        ]);
    }

    public function issue(Request $request, CardService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'member_id' => ['required', 'integer'],
        ]);

        $member = Member::query()->findOrFail((int) $data['member_id']);
        $card = $service->issueIndividual($user, $member, true);
        $card->load(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken']);

        return response()->json([
            'data' => self::serializeCard($card),
        ], 201);
    }

    public function bulkIssue(Request $request, CardService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'cards.bulk_issue', 'cards');

        $query = Member::query()->where('status', 'active');
        ScopeGuard::applyScope($query, $user);

        // Bounded batch of up to 100 eligible members per execution (WhoGoHost safe — Plan §11.7)
        $eligible = $query->limit(100)->get();
        $issued = 0;
        $skipped = 0;

        foreach ($eligible as $member) {
            if ($member->activeCard()->exists()) {
                $skipped++;
                continue;
            }
            $service->issueIndividual($user, $member, false);
            $issued++;
        }

        AuditService::record(
            action: 'card.bulk_issue_executed',
            entityType: 'member_card_batch',
            actor: $user,
            metadata: ['issued_count' => $issued, 'skipped_count' => $skipped]
        );

        return response()->json([
            'issued_count' => $issued,
            'skipped_count' => $skipped,
        ]);
    }

    public function reissue(Request $request, MemberCard $card, CardService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'reason' => ['required', 'string', 'min:4', 'max:255'],
        ]);

        $newCard = $service->reissue($user, $card, trim($data['reason']));
        $newCard->load(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken']);

        return response()->json([
            'data' => self::serializeCard($newCard),
        ]);
    }

    public function revoke(Request $request, MemberCard $card, CardService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'reason' => ['required', 'string', 'min:4', 'max:255'],
        ]);

        $updated = $service->revoke($user, $card, trim($data['reason']));
        $updated->load(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken']);

        return response()->json([
            'data' => self::serializeCard($updated),
        ]);
    }

    public function downloadPdf(Request $request, MemberCard $card, CardService $service): Response
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'cards.view', 'cards');

        $card->loadMissing('member.pollingUnit');
        ScopeGuard::assertUnitInScope($user, $card->member->pollingUnit, 'cards.pdf');

        $bytes = $service->renderPdfBytes($card);

        AuditService::record(
            action: 'card.pdf_downloaded',
            entityType: 'member_card',
            entityId: $card->card_number,
            actor: $user
        );

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$card->card_number}-CR80.pdf\"",
        ]);
    }

    public function verifyPublic(string $token, CardService $service): JsonResponse
    {
        return response()->json([
            'data' => $service->verifyOpaqueToken($token),
        ]);
    }

    private static function serializeCard(MemberCard $c): array
    {
        $rawToken = $c->status === 'active'
            ? CryptoVault::decryptField($c->verificationToken?->encrypted_verify_token)
            : null;

        return [
            'id' => $c->id,
            'card_number' => $c->card_number,
            'member_id' => $c->member_id,
            'public_member_id' => $c->member->public_member_id,
            'member_name' => $c->member->full_name,
            'position_display' => $c->position_snapshot,
            'lga_name' => $c->member->lga->name,
            'ward_name' => $c->member->ward->name,
            'pu_label' => $c->member->pollingUnit->display_label,
            'template_version' => $c->template_version,
            'status' => $c->status,
            'issued_at' => $c->issued_at->toIso8601String(),
            'expires_at' => $c->expires_at?->toIso8601String(),
            'revoked_reason' => $c->revoked_reason,
            'verification_url' => $rawToken
                ? config('agcn.verification_base_url') . '/' . $rawToken
                : null,
        ];
    }
}
