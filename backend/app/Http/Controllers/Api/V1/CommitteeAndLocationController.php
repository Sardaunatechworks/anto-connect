<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Appointments\AppointmentService;
use App\Domains\Governance\AuditService;
use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Appointment;
use App\Models\CommitteePositionSlot;
use App\Models\LocationUnit;
use App\Models\MasterDataImport;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CommitteeAndLocationController extends Controller
{
    public function locations(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'locations.view', 'locations');

        $unitType = (string) $request->query('unit_type', 'lga');
        $parentId = $request->query('parent_id');

        $query = LocationUnit::query()->where('unit_type', $unitType)->orderBy('code');
        if ($parentId) {
            $query->where('parent_id', (int) $parentId);
        }

        $units = $query->get()->filter(function (LocationUnit $u) use ($user) {
            if (ScopeGuard::isUnitInScope($user, $u)) {
                return true;
            }
            // Allow parent LGA/Ward dropdown visibility if user has a child Ward/PU grant underneath it
            foreach (ScopeGuard::activeGrants($user) as $g) {
                if ($g->scopeUnit) {
                    if ($u->unit_type === 'lga' && $g->scopeUnit->lga_id === $u->id) {
                        return true;
                    }
                    if ($u->unit_type === 'ward' && $g->scopeUnit->ward_id === $u->id) {
                        return true;
                    }
                }
            }
            return false;
        })->values();

        $latestImport = MasterDataImport::query()->latest('id')->first();

        return response()->json([
            'data' => $units->map(fn (LocationUnit $u) => [
                'id' => $u->id,
                'unit_type' => $u->unit_type,
                'code' => $u->code,
                'name' => $u->name,
                'display_label' => $u->display_label,
                'parent_id' => $u->parent_id,
                'lga_id' => $u->lga_id,
                'ward_id' => $u->ward_id,
                'verification_status' => $u->verification_status,
            ]),
            'provenance' => $latestImport ? [
                'version' => $latestImport->version_tag,
                'source' => $latestImport->source_filename,
                'sha256' => $latestImport->source_sha256,
            ] : null,
        ]);
    }

    public function slots(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'appointments.view', 'committees');

        $unitType = (string) $request->query('unit_type', 'lga');

        $slots = CommitteePositionSlot::query()
            ->with(['unit', 'position'])
            ->withCount(['activeAppointments as filled_slots'])
            ->whereHas('unit', fn ($q) => $q->where('unit_type', $unitType))
            ->get()
            ->filter(fn (CommitteePositionSlot $s) => ScopeGuard::isUnitInScope($user, $s->unit))
            ->values();

        return response()->json([
            'data' => $slots->map(fn (CommitteePositionSlot $s) => [
                'id' => $s->id,
                'unit_id' => $s->unit_id,
                'unit_type' => $s->unit->unit_type,
                'unit_code' => $s->unit->code,
                'unit_name' => $s->unit->name,
                'position_code' => $s->position->code,
                'position_title' => $s->position->title,
                'max_slots' => $s->max_slots,
                'filled_slots' => (int) $s->filled_slots,
                'vacant_slots' => max(0, $s->max_slots - (int) $s->filled_slots),
            ]),
        ]);
    }

    public function appointments(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'appointments.view', 'appointments');

        $query = Appointment::query()->with(['member', 'slot.position', 'unit', 'submittedBy', 'approvedBy']);
        ScopeGuard::applyScope($query, $user);

        $rows = $query->orderByDesc('id')->limit(100)->get();

        return response()->json([
            'data' => $rows->map(fn (Appointment $a) => self::serializeAppointment($a))->values(),
        ]);
    }

    public function proposeAppointment(Request $request, AppointmentService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'slot_id' => ['required', 'integer'],
            'member_id' => ['required', 'integer'],
            'effective_from' => ['required', 'date'],
        ]);

        $res = $service->propose($user, (int) $data['slot_id'], (int) $data['member_id'], $data['effective_from']);

        return response()->json([
            'data' => self::serializeAppointment($res['appointment']),
            'conflict_warning' => $res['conflict_warning'],
        ], 201);
    }

    public function decideAppointment(Request $request, Appointment $appointment, AppointmentService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'decision' => ['required', 'in:active,rejected'],
            'reason' => ['required', 'string', 'min:4', 'max:255'],
        ]);

        $updated = $service->decide($user, $appointment, $data['decision'], trim($data['reason']));

        return response()->json([
            'data' => self::serializeAppointment($updated),
        ]);
    }

    public function activities(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'activities.view', 'activities');

        $query = Activity::query()->with(['unit', 'creator']);
        ScopeGuard::applyScope($query, $user);

        $rows = $query->orderByDesc('activity_date')->limit(50)->get();

        return response()->json([
            'data' => $rows->map(fn (Activity $a) => [
                'id' => $a->id,
                'title' => $a->title,
                'activity_date' => $a->activity_date->format('Y-m-d'),
                'unit_label' => $a->unit?->display_label ?? 'AGCN Central',
                'aggregate_attendance' => $a->aggregate_attendance,
                'summary' => $a->summary,
                'creator_name' => $a->creator?->name ?? 'Coordinator',
            ])->values(),
        ]);
    }

    public function storeActivity(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'activities.create', 'activities');

        $data = $request->validate([
            'title' => ['required', 'string', 'min:4', 'max:180'],
            'activity_date' => ['required', 'date'],
            'lga_id' => ['nullable', 'integer'],
            'ward_id' => ['nullable', 'integer'],
            'pu_id' => ['nullable', 'integer'],
            'aggregate_attendance' => ['nullable', 'integer', 'min:1', 'max:50000'],
            'summary' => ['nullable', 'string', 'max:1000'],
        ]);

        $targetUnitId = $data['pu_id'] ?? $data['ward_id'] ?? $data['lga_id'] ?? null;
        if ($targetUnitId) {
            $unit = LocationUnit::query()->findOrFail($targetUnitId);
            ScopeGuard::assertUnitInScope($user, $unit, 'activities.create');
        }

        $activity = Activity::query()->create([
            'unit_id' => $targetUnitId,
            'lga_id' => $data['lga_id'] ?? null,
            'ward_id' => $data['ward_id'] ?? null,
            'pu_id' => $data['pu_id'] ?? null,
            'title' => trim($data['title']),
            'activity_date' => $data['activity_date'],
            'aggregate_attendance' => $data['aggregate_attendance'] ?? null,
            'summary' => isset($data['summary']) ? trim($data['summary']) : null,
            'created_by_user_id' => $user->id,
        ]);

        AuditService::record(
            action: 'activity.recorded',
            entityType: 'activity',
            entityId: $activity->id,
            actor: $user
        );

        return response()->json(['data' => ['id' => $activity->id]], 201);
    }

    private static function serializeAppointment(Appointment $a): array
    {
        return [
            'id' => $a->id,
            'member_id' => $a->member_id,
            'public_member_id' => $a->member->public_member_id,
            'member_name' => $a->member->full_name,
            'unit_id' => $a->unit_id,
            'unit_type' => $a->unit->unit_type,
            'unit_label' => $a->unit->display_label,
            'position_code' => $a->slot->position->code,
            'position_title' => $a->slot->position->title,
            'status' => $a->status,
            'conflict_warning' => $a->conflict_warning,
            'effective_from' => $a->effective_from->format('Y-m-d'),
            'effective_to' => $a->effective_to?->format('Y-m-d'),
            'submitted_by_name' => $a->submittedBy?->name ?? 'User',
            'approved_by_name' => $a->approvedBy?->name,
            'decision_reason' => $a->decision_reason,
            'created_at' => $a->created_at->toIso8601String(),
        ];
    }
}
