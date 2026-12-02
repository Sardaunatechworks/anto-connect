<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Members\MemberService;
use App\Http\Controllers\Controller;
use App\Models\MembershipReview;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        ScopeGuard::requirePermission($user, 'reviews.view', 'reviews');

        $canReviewDuplicates = ScopeGuard::hasPermission($user, 'duplicates.review');

        $query = MembershipReview::query()
            ->with([
                'member.lga',
                'member.ward',
                'member.pollingUnit',
                'member.activeAppointments.slot.position',
                'member.activeAppointments.unit',
                'member.activeCard',
                'candidateMember',
                'submittedBy',
                'reviewedBy',
            ])
            ->whereHas('member', function ($mq) use ($user) {
                ScopeGuard::applyScope($mq, $user);
            });

        if (! $canReviewDuplicates) {
            $query->where('review_type', '!=', 'duplicate_match');
        }

        if ($request->filled('status')) {
            $query->where('status', (string) $request->query('status'));
        }

        $items = $query->orderByDesc('id')->limit(100)->get();

        return response()->json([
            'data' => $items->map(fn (MembershipReview $r) => [
                'id' => $r->id,
                'review_type' => $r->review_type,
                'status' => $r->status,
                'match_signal' => $r->match_signal,
                'masked_identifier' => $r->masked_identifier,
                'member' => MemberController::serializeMember($r->member),
                'candidate_member' => $r->candidateMember ? [
                    'id' => $r->candidateMember->id,
                    'public_member_id' => $r->candidateMember->public_member_id,
                    'full_name' => $r->candidateMember->full_name,
                    'status' => $r->candidateMember->status,
                ] : null,
                'submitted_by_name' => $r->submittedBy?->name ?? 'Registrar',
                'decision_reason' => $r->decision_reason,
                'reviewed_by_name' => $r->reviewedBy?->name,
                'reviewed_at' => $r->reviewed_at?->toIso8601String(),
                'created_at' => $r->created_at->toIso8601String(),
            ])->values(),
        ]);
    }

    public function decide(Request $request, MembershipReview $review, MemberService $service): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $data = $request->validate([
            'decision' => ['required', 'in:approved,returned_for_correction,rejected'],
            'reason' => ['required', 'string', 'min:4', 'max:255'],
        ]);

        $decided = $service->decideReview($user, $review, $data['decision'], trim($data['reason']));

        return response()->json([
            'data' => [
                'id' => $decided->id,
                'status' => $decided->status,
                'decision_reason' => $decided->decision_reason,
                'reviewed_at' => $decided->reviewed_at?->toIso8601String(),
            ],
        ]);
    }
}
