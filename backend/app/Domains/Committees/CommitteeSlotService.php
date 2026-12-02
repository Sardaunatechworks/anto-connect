<?php

namespace App\Domains\Committees;

use App\Models\CommitteePosition;
use App\Models\CommitteePositionSlot;
use App\Models\LocationUnit;
use Illuminate\Support\Facades\DB;

final class CommitteeSlotService
{
    /**
     * Synchronizes the data-driven position catalogue and unit slots (SRS §2, OD-01).
     * Baseline 5 ward positions -> 6,943 total slots; 6 ward positions -> 6,965 total slots.
     */
    public static function syncCatalogueAndSlots(int $wardCommitteeTotalPositions = 5): array
    {
        $wardOtherMemberSlots = max(1, $wardCommitteeTotalPositions - 3);

        return DB::transaction(function () use ($wardOtherMemberSlots, $wardCommitteeTotalPositions) {
            $catalogue = [
                // Central Secretariat: 2 positions
                ['unit_type' => 'central', 'code' => 'central_coordinator', 'title' => 'Central Coordinator', 'slots' => 1, 'sort' => 1],
                ['unit_type' => 'central', 'code' => 'central_secretary', 'title' => 'Central Secretary', 'slots' => 1, 'sort' => 2],

                // LGA Committees: 3 positions per LGA
                ['unit_type' => 'lga', 'code' => 'lga_coordinator', 'title' => 'LGA Coordinator', 'slots' => 1, 'sort' => 1],
                ['unit_type' => 'lga', 'code' => 'lga_assistant_coordinator', 'title' => 'Assistant Coordinator', 'slots' => 1, 'sort' => 2],
                ['unit_type' => 'lga', 'code' => 'lga_secretary', 'title' => 'LGA Secretary', 'slots' => 1, 'sort' => 3],

                // Ward Committees: 5 baseline (Coordinator + Assistant + Secretary + 2 members) or 6 (+ 3 members)
                ['unit_type' => 'ward', 'code' => 'ward_coordinator', 'title' => 'Ward Coordinator', 'slots' => 1, 'sort' => 1],
                ['unit_type' => 'ward', 'code' => 'ward_assistant', 'title' => 'Ward Assistant', 'slots' => 1, 'sort' => 2],
                ['unit_type' => 'ward', 'code' => 'ward_secretary', 'title' => 'Ward Secretary', 'slots' => 1, 'sort' => 3],
                ['unit_type' => 'ward', 'code' => 'ward_committee_member', 'title' => 'Ward Committee Member', 'slots' => $wardOtherMemberSlots, 'sort' => 4],

                // Polling Unit Committees: 15 positions per PU (Coordinator + Assistant + Secretary + 12 members)
                ['unit_type' => 'pu', 'code' => 'pu_coordinator', 'title' => 'PU Coordinator', 'slots' => 1, 'sort' => 1],
                ['unit_type' => 'pu', 'code' => 'pu_assistant', 'title' => 'PU Assistant', 'slots' => 1, 'sort' => 2],
                ['unit_type' => 'pu', 'code' => 'pu_secretary', 'title' => 'PU Secretary', 'slots' => 1, 'sort' => 3],
                ['unit_type' => 'pu', 'code' => 'pu_committee_member', 'title' => 'PU Committee Member', 'slots' => 12, 'sort' => 4],
            ];

            $positionsByTier = [];
            foreach ($catalogue as $item) {
                $pos = CommitteePosition::query()->updateOrCreate(
                    ['code' => $item['code']],
                    [
                        'unit_type' => $item['unit_type'],
                        'title' => $item['title'],
                        'default_slots' => $item['slots'],
                        'sort_order' => $item['sort'],
                        'is_active' => true,
                    ]
                );
                $positionsByTier[$item['unit_type']][] = $pos;
            }

            $nowDate = now()->toDateString();
            foreach (['central', 'lga', 'ward', 'pu'] as $tier) {
                $unitIds = LocationUnit::query()->where('unit_type', $tier)->pluck('id');
                foreach ($positionsByTier[$tier] as $pos) {
                    $rows = [];
                    foreach ($unitIds as $uid) {
                        $rows[] = [
                            'unit_id' => $uid,
                            'committee_position_id' => $pos->id,
                            'max_slots' => $pos->default_slots,
                            'effective_from' => $nowDate,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ];
                    }
                    foreach (array_chunk($rows, 250) as $chunk) {
                        CommitteePositionSlot::query()->upsert(
                            $chunk,
                            ['unit_id', 'committee_position_id'],
                            ['max_slots', 'updated_at']
                        );
                    }
                }
            }

            return [
                'ward_slots_per_unit' => $wardCommitteeTotalPositions,
                'total_configured_slots' => (int) CommitteePositionSlot::query()->sum('max_slots'),
            ];
        });
    }
}
