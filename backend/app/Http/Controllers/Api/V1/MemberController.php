<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Members\MemberService;
use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class MemberController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'members.view', 'members');

        $query = Member::query()->with([
            'lga',
            'ward',
            'pollingUnit',
            'activeAppointments.slot.position',
            'activeAppointments.unit',
            'activeCard',
        ]);

        ScopeGuard::applyScope($query, $user);

        if ($request->filled('status')) {
            $query->where('status', (string) $request->query('status'));
        }
        if ($request->filled('lga_id')) {
            $query->where('lga_id', (int) $request->query('lga_id'));
        }
        if ($request->filled('ward_id')) {
            $query->where('ward_id', (int) $request->query('ward_id'));
        }
        if ($request->filled('pu_id')) {
            $query->where('pu_id', (int) $request->query('pu_id'));
        }

        // FR-14: Scoped search strictly by Name or Public Member ID (sensitive IDs excluded)
        if ($request->filled('q')) {
            $term = trim((string) $request->query('q'));
            $query->where(function ($sub) use ($term) {
                $sub->where('public_member_id', 'like', "%{$term}%")
                    ->orWhere('full_name', 'like', "%{$term}%");
            });
        }

        $paginator = $query->orderByDesc('id')->paginate(50);

        return response()->json([
            'data' => collect($paginator->items())->map(fn (Member $m) => self::serializeMember($m))->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function show(Request $request, Member $member): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'members.view', 'members');

        $member->load(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position', 'activeAppointments.unit', 'activeCard', 'statusHistories.actor']);
        ScopeGuard::assertUnitInScope($user, $member->pollingUnit, 'members.show');

        return response()->json([
            'data' => [
                'member' => self::serializeMember($member),
                'status_history' => $member->statusHistories->map(fn ($h) => [
                    'from_status' => $h->from_status,
                    'to_status' => $h->to_status,
                    'reason' => $h->reason,
                    'actor_name' => $h->actor?->name ?? 'System',
                    'created_at' => $h->created_at->toIso8601String(),
                ])->values(),
            ],
        ]);
    }

    public function store(Request $request, MemberService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'lga_id' => ['required', 'integer'],
            'ward_id' => ['required', 'integer'],
            'pu_id' => ['required', 'integer'],
            'full_name' => ['required', 'string', 'min:3', 'max:160'],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:160'],
            'vin' => ['nullable', 'string', 'max:40'],
            'nin' => ['nullable', 'string', 'max:32'],
            'dob' => ['nullable', 'date', 'before_or_equal:today'],
            'address' => ['nullable', 'string', 'max:240'],
            'party_membership_id' => ['nullable', 'string', 'max:48'],
            'privacy_notice_accepted' => ['nullable', 'boolean'],
            'submit_immediately' => ['nullable', 'boolean'],
        ]);

        $result = $service->register($user, $validated);

        return response()->json([
            'data' => self::serializeMember($result['member']),
            'duplicate_flagged' => $result['duplicate_flagged'],
        ], 201);
    }

    public function update(Request $request, Member $member, MemberService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'members.update', 'members');

        $member->loadMissing('pollingUnit');
        ScopeGuard::assertUnitInScope($user, $member->pollingUnit, 'members.update');

        if ($request->filled('status_transition')) {
            $data = $request->validate([
                'status_transition' => ['required', 'in:suspended,active,expired,withdrawn_archived'],
                'reason' => ['required', 'string', 'min:5', 'max:255'],
            ]);
            $updated = $service->changeStatus($user, $member, $data['status_transition'], $data['reason']);
            $updated->load(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position', 'activeAppointments.unit', 'activeCard']);
            return response()->json(['data' => self::serializeMember($updated)]);
        }

        $validated = $request->validate([
            'full_name' => ['sometimes', 'string', 'min:3', 'max:160'],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:160'],
            'version' => ['required', 'integer'],
        ]);

        // Optimistic concurrency check (SRS §13)
        if ((int) $validated['version'] !== $member->version) {
            throw ValidationException::withMessages([
                'version' => ['Record was modified by another user. Refresh before saving changes.'],
            ]);
        }

        if (! in_array($member->status, ['draft', 'needs_correction', 'active'], true)) {
            throw new AccessDeniedHttpException('Only draft, correction-requested, or active records can be updated.');
        }

        $member->update([
            'full_name' => isset($validated['full_name']) ? trim($validated['full_name']) : $member->full_name,
            'phone' => array_key_exists('phone', $validated) ? $validated['phone'] : $member->phone,
            'email' => array_key_exists('email', $validated) ? $validated['email'] : $member->email,
            'version' => $member->version + 1,
        ]);

        $member->load(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position', 'activeAppointments.unit', 'activeCard']);
        return response()->json(['data' => self::serializeMember($member)]);
    }

    public static function serializeMember(Member $m): array
    {
        return [
            'id' => $m->id,
            'public_member_id' => $m->public_member_id,
            'full_name' => $m->full_name,
            'phone' => $m->phone,
            'email' => $m->email,
            'status' => $m->status,
            'lga' => [
                'id' => $m->lga->id,
                'code' => $m->lga->code,
                'name' => $m->lga->name,
            ],
            'ward' => [
                'id' => $m->ward->id,
                'code' => $m->ward->code,
                'name' => $m->ward->name,
            ],
            'polling_unit' => [
                'id' => $m->pollingUnit->id,
                'code' => $m->pollingUnit->code,
                'name' => $m->pollingUnit->name,
                'display_label' => $m->pollingUnit->display_label,
            ],
            'active_positions' => $m->relationLoaded('activeAppointments')
                ? $m->activeAppointments->map(fn ($a) => [
                    'appointment_id' => $a->id,
                    'position_name' => $a->slot->position->title,
                    'unit_label' => $a->unit->display_label,
                    'effective_from' => $a->effective_from->format('Y-m-d'),
                ])->values()
                : [],
            'active_card' => $m->relationLoaded('activeCard') && $m->activeCard
                ? [
                    'id' => $m->activeCard->id,
                    'card_number' => $m->activeCard->card_number,
                    'status' => $m->activeCard->status,
                    'issued_at' => $m->activeCard->issued_at->toIso8601String(),
                    'expires_at' => $m->activeCard->expires_at?->toIso8601String(),
                ]
                : null,
            'has_photo' => (bool) $m->photo_private_path,
            'submitted_by_id' => $m->submitted_by_user_id,
            'created_at' => $m->created_at->toIso8601String(),
            'updated_at' => $m->updated_at->toIso8601String(),
            'version' => $m->version,
        ];
    }
}
