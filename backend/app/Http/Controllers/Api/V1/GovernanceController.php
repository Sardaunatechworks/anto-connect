<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Committees\CommitteeSlotService;
use App\Domains\Governance\AuditService;
use App\Http\Controllers\Controller;
use App\Models\AuditEvent;
use App\Models\Member;
use App\Models\PrivacyRequest;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\UserRoleGrant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class GovernanceController extends Controller
{
    public function registrationPolicy(): JsonResponse
    {
        return response()->json([
            'data' => [
                'nin_enabled' => (bool) SystemSetting::getValue('nin_collection_enabled', config('agcn.nin_collection_enabled', true)),
                'vin_mode' => (string) SystemSetting::getValue('vin_mode', 'optional'),
                'dob_mode' => (string) SystemSetting::getValue('dob_mode', 'optional'),
                'address_mode' => (string) SystemSetting::getValue('address_mode', 'optional'),
                'photo_mode' => (string) SystemSetting::getValue('photo_mode', 'optional'),
                'privacy_notice_summary' => 'ANTO Grassroots Coordination Network (AGCN) processes minimum necessary membership records strictly for internal committee coordination, card issuance, and accountable administration across Dutse and Kiyawa LGAs under Nigeria Data Protection Act (NDPA) 2023 safeguards.',
            ],
        ]);
    }

    public function auditEvents(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'governance.audit', 'audit');

        $rows = AuditEvent::query()->orderByDesc('id')->limit(100)->get();

        return response()->json([
            'data' => $rows->map(fn (AuditEvent $e) => [
                'id' => $e->id,
                'action' => $e->action,
                'entity_type' => $e->entity_type,
                'entity_id' => $e->entity_id,
                'actor_name' => $e->actor_name,
                'scope_label' => $e->scope_type,
                'reason' => $e->reason,
                'outcome' => $e->outcome,
                'event_hash' => $e->event_hash,
                'created_at' => $e->created_at->utc()->toIso8601String(),
            ])->values(),
        ]);
    }

    /**
     * Grants an explicit scoped role while strictly blocking self-elevation (FR-02).
     */
    public function grantRole(Request $request): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        ScopeGuard::requirePermission($actor, 'governance.manage_roles', 'roles');

        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'role_code' => ['required', 'string', 'exists:roles,code'],
            'scope_type' => ['required', 'in:central,lga,ward,pu,verification'],
            'scope_unit_id' => ['nullable', 'integer', 'exists:location_units,id'],
            'valid_until' => ['nullable', 'date', 'after:now'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        if ((int) $data['user_id'] === $actor->id) {
            AuditService::record(
                action: 'role.self_elevation_blocked',
                entityType: 'user_role_grant',
                actor: $actor,
                reason: 'Blocked attempt to grant or elevate own role',
                outcome: 'denied'
            );
            throw new AccessDeniedHttpException('Self-elevation and self-approval of role grants are strictly prohibited (FR-02).');
        }

        $role = Role::query()->where('code', $data['role_code'])->firstOrFail();

        $grant = UserRoleGrant::query()->create([
            'user_id' => (int) $data['user_id'],
            'role_id' => $role->id,
            'scope_type' => $data['scope_type'],
            'scope_unit_id' => $data['scope_unit_id'] ?? null,
            'valid_from' => now(),
            'valid_until' => $data['valid_until'] ?? null,
            'granted_by_user_id' => $actor->id,
            'reason' => trim($data['reason']),
            'is_break_glass' => false,
        ]);

        AuditService::record(
            action: 'role.granted',
            entityType: 'user_role_grant',
            entityId: $grant->id,
            actor: $actor,
            reason: trim($data['reason']),
            metadata: [
                'target_user_id' => $grant->user_id,
                'role_code' => $role->code,
                'scope_type' => $grant->scope_type,
                'scope_unit_id' => $grant->scope_unit_id,
            ]
        );

        return response()->json(['data' => ['id' => $grant->id]], 201);
    }

    /**
     * Time-bounded emergency break-glass access with mandatory reason and high-priority audit (FR-03).
     */
    public function activateBreakGlass(Request $request): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        ScopeGuard::requirePermission($actor, 'governance.break_glass', 'break_glass');

        $data = $request->validate([
            'target_user_id' => ['required', 'integer', 'exists:users,id'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:240'],
            'reason' => ['required', 'string', 'min:10', 'max:255'],
        ]);

        if ((int) $data['target_user_id'] === $actor->id) {
            throw new AccessDeniedHttpException('Break-glass access requires dual-person authorization and cannot be self-granted.');
        }

        $role = Role::query()->where('code', 'central_secretary')->firstOrFail();

        $grant = UserRoleGrant::query()->create([
            'user_id' => (int) $data['target_user_id'],
            'role_id' => $role->id,
            'scope_type' => 'central',
            'valid_from' => now(),
            'valid_until' => now()->addMinutes((int) $data['duration_minutes']),
            'granted_by_user_id' => $actor->id,
            'reason' => trim($data['reason']),
            'is_break_glass' => true,
        ]);

        AuditService::record(
            action: 'security.break_glass_activated',
            entityType: 'user_role_grant',
            entityId: $grant->id,
            actor: $actor,
            reason: trim($data['reason']),
            metadata: [
                'target_user_id' => $grant->user_id,
                'expires_at' => $grant->valid_until?->toIso8601String(),
            ]
        );

        return response()->json([
            'data' => [
                'id' => $grant->id,
                'expires_at' => $grant->valid_until?->toIso8601String(),
            ],
        ], 201);
    }

    public function privacyRequests(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'governance.privacy_requests', 'privacy');

        $rows = PrivacyRequest::query()->orderByDesc('id')->limit(50)->get();

        return response()->json([
            'data' => $rows->map(fn (PrivacyRequest $p) => [
                'id' => $p->id,
                'public_member_id' => $p->public_member_id,
                'request_type' => $p->request_type,
                'status' => $p->status,
                'reason' => $p->reason,
                'created_at' => $p->created_at->toIso8601String(),
            ])->values(),
        ]);
    }

    public function storePrivacyRequest(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'governance.privacy_requests', 'privacy');

        $data = $request->validate([
            'public_member_id' => ['required', 'string', 'max:24'],
            'request_type' => ['required', 'in:locate,correct,export,restrict,erase'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        $member = Member::query()->where('public_member_id', trim($data['public_member_id']))->first();

        $reqRecord = PrivacyRequest::query()->create([
            'member_id' => $member?->id,
            'public_member_id' => trim($data['public_member_id']),
            'request_type' => $data['request_type'],
            'status' => 'open',
            'reason' => trim($data['reason']),
            'requested_by_user_id' => $user->id,
            'due_at' => now()->addDays(30)->toDateString(),
        ]);

        AuditService::record(
            action: 'privacy.request_logged',
            entityType: 'privacy_request',
            entityId: $reqRecord->id,
            actor: $user,
            reason: trim($data['reason']),
            metadata: ['request_type' => $data['request_type'], 'public_member_id' => $reqRecord->public_member_id]
        );

        return response()->json(['data' => ['id' => $reqRecord->id]], 201);
    }

    public function settings(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'governance.view', 'settings');

        return response()->json([
            'data' => [
                'ward_committee_slots' => (int) SystemSetting::getValue('ward_committee_slots', 5),
                'nin_collection_enabled' => (bool) SystemSetting::getValue('nin_collection_enabled', config('agcn.nin_collection_enabled', true)),
                'vin_mode' => (string) SystemSetting::getValue('vin_mode', 'optional'),
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'governance.settings', 'settings');

        $data = $request->validate([
            'ward_committee_slots' => ['required', 'integer', 'in:5,6'],
            'nin_collection_enabled' => ['sometimes', 'boolean'],
        ]);

        $slots = (int) $data['ward_committee_slots'];
        SystemSetting::setValue('ward_committee_slots', $slots, $user->id, 'OD-01 sponsor configuration update');
        if (array_key_exists('nin_collection_enabled', $data)) {
            SystemSetting::setValue('nin_collection_enabled', (bool) $data['nin_collection_enabled'], $user->id, 'OD-03 NIN collection toggle');
        }
        $summary = CommitteeSlotService::syncCatalogueAndSlots($slots);

        AuditService::record(
            action: 'settings.ward_slots_updated',
            entityType: 'system_setting',
            entityId: 'ward_committee_slots',
            actor: $user,
            reason: "Updated Ward Committee capacity to {$slots} slots",
            metadata: $summary
        );

        return response()->json(['data' => $summary]);
    }
}
