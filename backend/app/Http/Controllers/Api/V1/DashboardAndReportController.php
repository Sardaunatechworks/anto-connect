<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Governance\AuditService;
use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Appointment;
use App\Models\CommitteePositionSlot;
use App\Models\ExportLog;
use App\Models\LocationUnit;
use App\Models\Member;
use App\Models\MemberCard;
use App\Models\MembershipReview;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DashboardAndReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'dashboard.view', 'dashboard');

        $memberQuery = Member::query();
        ScopeGuard::applyScope($memberQuery, $user);

        $statusCounts = (clone $memberQuery)
            ->selectRaw('status, COUNT(*) as cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status')
            ->map(fn ($v) => (int) $v)
            ->all();

        $uniqueActiveMembers = (int) ($statusCounts['active'] ?? 0);

        // Scoped committee slot calculation (never equated with member count — SRS §2)
        $slotQuery = CommitteePositionSlot::query()
            ->join('location_units', 'location_units.id', '=', 'committee_position_slots.unit_id');

        $grants = ScopeGuard::activeGrants($user);
        $isCentral = $grants->contains(fn ($g) => $g->scope_type === 'central' || $g->is_break_glass);
        if (! $isCentral) {
            $slotQuery->where(function ($sub) use ($grants) {
                foreach ($grants as $g) {
                    if ($g->scope_type === 'lga' && $g->scope_unit_id) {
                        $sub->orWhere('location_units.id', $g->scope_unit_id)
                            ->orWhere('location_units.lga_id', $g->scope_unit_id);
                    } elseif ($g->scope_type === 'ward' && $g->scope_unit_id) {
                        $sub->orWhere('location_units.id', $g->scope_unit_id)
                            ->orWhere('location_units.ward_id', $g->scope_unit_id);
                    } elseif ($g->scope_type === 'pu' && $g->scope_unit_id) {
                        $sub->orWhere('location_units.id', $g->scope_unit_id);
                    }
                }
            });
        }

        $totalSlots = (int) (clone $slotQuery)->sum('committee_position_slots.max_slots');

        $apptQuery = Appointment::query();
        ScopeGuard::applyScope($apptQuery, $user);
        $filledSlots = (int) (clone $apptQuery)->where('status', 'active')->count();
        $pendingAppts = (int) (clone $apptQuery)->where('status', 'pending_review')->count();

        $reviewQuery = MembershipReview::query()->whereHas('member', function ($mq) use ($user) {
            ScopeGuard::applyScope($mq, $user);
        })->where('status', 'pending');

        $pendingInitialReviews = (int) (clone $reviewQuery)->where('review_type', '!=', 'duplicate_match')->count();
        $pendingDuplicates = ScopeGuard::hasPermission($user, 'duplicates.review')
            ? (int) (clone $reviewQuery)->where('review_type', 'duplicate_match')->count()
            : 0;

        $cardQuery = MemberCard::query()->whereHas('member', function ($mq) use ($user) {
            ScopeGuard::applyScope($mq, $user);
        });
        $cardsByStatus = (clone $cardQuery)
            ->selectRaw('status, COUNT(*) as cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status')
            ->map(fn ($v) => (int) $v)
            ->all();

        $lgas = LocationUnit::query()
            ->where('unit_type', 'lga')
            ->orderBy('code')
            ->get()
            ->filter(fn (LocationUnit $lga) => $isCentral || ScopeGuard::isUnitInScope($user, $lga) || $grants->contains(
                fn ($g) => $g->scopeUnit && $g->scopeUnit->lga_id === $lga->id
            ));

        $lgaBreakdown = $lgas->map(function (LocationUnit $lga) {
            $wardCount = LocationUnit::query()->where('unit_type', 'ward')->where('lga_id', $lga->id)->count();
            $puCount = LocationUnit::query()->where('unit_type', 'pu')->where('lga_id', $lga->id)->count();
            $verifiedPuCount = LocationUnit::query()
                ->where('unit_type', 'pu')
                ->where('lga_id', $lga->id)
                ->where('verification_status', 'verified')
                ->count();
            $activeMem = Member::query()->where('lga_id', $lga->id)->where('status', 'active')->count();
            $lgaSlots = (int) CommitteePositionSlot::query()
                ->join('location_units', 'location_units.id', '=', 'committee_position_slots.unit_id')
                ->where(fn ($q) => $q->where('location_units.id', $lga->id)->orWhere('location_units.lga_id', $lga->id))
                ->sum('committee_position_slots.max_slots');
            $lgaFilled = Appointment::query()->where('lga_id', $lga->id)->where('status', 'active')->count();

            return [
                'lga_code' => $lga->code,
                'lga_name' => $lga->name,
                'ward_count' => $wardCount,
                'pu_count' => $puCount,
                'verified_pu_count' => $verifiedPuCount,
                'active_members' => $activeMem,
                'total_slots' => $lgaSlots,
                'filled_slots' => $lgaFilled,
            ];
        })->values();

        $activityQuery = Activity::query();
        ScopeGuard::applyScope($activityQuery, $user);

        return response()->json([
            'data' => [
                'scope_label' => ScopeGuard::scopeSummaryLabel($user),
                'members_by_status' => $statusCounts,
                'unique_active_members' => $uniqueActiveMembers,
                'committee_capacity' => [
                    'total_configured_slots' => $totalSlots,
                    'filled_active_slots' => $filledSlots,
                    'vacant_slots' => max(0, $totalSlots - $filledSlots),
                    'ward_slots_per_unit' => (int) SystemSetting::getValue('ward_committee_slots', 5),
                ],
                'queues' => [
                    'pending_member_reviews' => $pendingInitialReviews,
                    'pending_duplicate_cases' => $pendingDuplicates,
                    'pending_appointments' => $pendingAppts,
                ],
                'cards_by_status' => $cardsByStatus,
                'lga_breakdown' => $lgaBreakdown,
                'recent_activities_count' => (int) $activityQuery->count(),
            ],
        ]);
    }

    /**
     * Permission-gated, purpose-confirmed, scoped CSV export excluding NIN/VIN/DOB/Address (FR-16).
     */
    public function exportMembers(Request $request): StreamedResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'exports.execute', 'exports');

        $validated = $request->validate([
            'purpose' => ['required', 'string', 'min:10', 'max:255'],
            'status' => ['nullable', 'string'],
        ]);

        $query = Member::query()->with(['lga', 'ward', 'pollingUnit']);
        ScopeGuard::applyScope($query, $user);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        $rows = $query->orderBy('id')->get();
        $scopeLabel = ScopeGuard::scopeSummaryLabel($user);

        ExportLog::query()->create([
            'user_id' => $user->id,
            'export_type' => 'scoped_members_csv',
            'scope_label' => $scopeLabel,
            'filters_json' => ['status' => $validated['status'] ?? 'all'],
            'purpose' => trim($validated['purpose']),
            'row_count' => $rows->count(),
            'created_at' => now(),
        ]);

        AuditService::record(
            action: 'export.members_csv',
            entityType: 'export',
            actor: $user,
            reason: trim($validated['purpose']),
            metadata: [
                'row_count' => $rows->count(),
                'scope' => $scopeLabel,
                'sensitive_columns_included' => false,
            ]
        );

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            // Strictly necessary administrative columns only — NO NIN, VIN, DOB, or Address (FR-16)
            fputcsv($out, [
                'Public Member ID',
                'Full Name',
                'Membership Status',
                'LGA Code',
                'LGA Name',
                'Ward Code',
                'Ward Name',
                'Polling Unit Code',
                'Polling Unit Name',
                'Registered At (UTC)',
            ]);
            foreach ($rows as $m) {
                fputcsv($out, [
                    $m->public_member_id,
                    $m->full_name,
                    $m->status,
                    $m->lga->code,
                    $m->lga->name,
                    $m->ward->code,
                    $m->ward->name,
                    $m->pollingUnit->code,
                    $m->pollingUnit->name,
                    $m->created_at->utc()->toIso8601String(),
                ]);
            }
            fclose($out);
        }, 'agcn-scoped-members.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
