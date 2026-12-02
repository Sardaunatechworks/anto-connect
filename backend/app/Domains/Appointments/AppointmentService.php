<?php

namespace App\Domains\Appointments;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Governance\AuditService;
use App\Models\Appointment;
use App\Models\AppointmentHistory;
use App\Models\CommitteePositionSlot;
use App\Models\Member;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

final class AppointmentService
{
    /**
     * Proposes an appointment for an approved active member with conflict detection (FR-09).
     *
     * @return array{appointment: Appointment, conflict_warning: string|null}
     */
    public function propose(User $submitter, int $slotId, int $memberId, string $effectiveFrom): array
    {
        ScopeGuard::requirePermission($submitter, 'appointments.propose', 'appointments');

        /** @var CommitteePositionSlot $slot */
        $slot = CommitteePositionSlot::query()->with(['unit', 'position'])->findOrFail($slotId);
        ScopeGuard::assertUnitInScope($submitter, $slot->unit, 'appointments.propose');

        /** @var Member $member */
        $member = Member::query()->with('pollingUnit')->findOrFail($memberId);
        if ($member->status !== 'active') {
            throw ValidationException::withMessages([
                'member_id' => ['Only approved Active members can be appointed to committee positions (FR-09).'],
            ]);
        }

        $warnings = [];
        $existingMemberActive = Appointment::query()
            ->with(['slot.position', 'unit'])
            ->where('member_id', $member->id)
            ->whereIn('status', ['active', 'pending_review'])
            ->get();

        if ($existingMemberActive->isNotEmpty()) {
            $titles = $existingMemberActive->map(
                fn (Appointment $a) => "{$a->slot->position->title} ({$a->unit->code})"
            )->implode(', ');
            $warnings[] = "Member already holds active/pending appointment(s): {$titles}";
        }

        $activeSlotHolders = Appointment::query()
            ->where('slot_id', $slot->id)
            ->where('status', 'active')
            ->count();

        if ($activeSlotHolders >= $slot->max_slots) {
            if ($slot->max_slots === 1) {
                $warnings[] = "Executive slot {$slot->position->title} currently has an incumbent; approving will close prior tenure with history.";
            } else {
                throw ValidationException::withMessages([
                    'slot_id' => ["All {$slot->max_slots} slots for {$slot->position->title} in {$slot->unit->code} are currently filled."],
                ]);
            }
        }

        $conflictWarning = ! empty($warnings) ? implode(' | ', $warnings) : null;

        return DB::transaction(function () use ($submitter, $slot, $member, $effectiveFrom, $conflictWarning) {
            $unit = $slot->unit;
            $appt = Appointment::query()->create([
                'member_id' => $member->id,
                'slot_id' => $slot->id,
                'unit_id' => $unit->id,
                'lga_id' => $unit->unit_type === 'lga' ? $unit->id : $unit->lga_id,
                'ward_id' => $unit->unit_type === 'ward' ? $unit->id : $unit->ward_id,
                'pu_id' => $unit->unit_type === 'pu' ? $unit->id : null,
                'status' => 'pending_review',
                'conflict_warning' => $conflictWarning,
                'effective_from' => $effectiveFrom,
                'submitted_by_user_id' => $submitter->id,
            ]);

            AppointmentHistory::query()->create([
                'appointment_id' => $appt->id,
                'action' => 'submitted',
                'from_status' => null,
                'to_status' => 'pending_review',
                'actor_user_id' => $submitter->id,
                'reason' => 'Submitted committee appointment proposal',
                'created_at' => now(),
            ]);

            AuditService::record(
                action: 'appointment.proposed',
                entityType: 'appointment',
                entityId: $appt->id,
                actor: $submitter,
                metadata: [
                    'member_id' => $member->public_member_id,
                    'position' => $slot->position->code,
                    'unit_code' => $unit->code,
                    'conflict_warning' => $conflictWarning,
                ],
                scopeType: $unit->unit_type,
                scopeUnitId: $unit->id,
            );

            return [
                'appointment' => $appt->fresh(['member', 'slot.position', 'unit', 'submittedBy']),
                'conflict_warning' => $conflictWarning,
            ];
        });
    }

    public function decide(User $approver, Appointment $appt, string $decision, string $reason): Appointment
    {
        ScopeGuard::requirePermission($approver, 'appointments.decide', 'appointments');
        $appt->loadMissing(['unit', 'slot.position', 'member']);
        ScopeGuard::assertUnitInScope($approver, $appt->unit, 'appointments.decide');

        if ($appt->status !== 'pending_review') {
            throw ValidationException::withMessages([
                'decision' => ['Only pending appointments can be decided.'],
            ]);
        }

        // Strict Separation of Duties: Submitter cannot approve own appointment (FR-09)
        if ($appt->submitted_by_user_id === $approver->id) {
            AuditService::record(
                action: 'appointment.self_approval_blocked',
                entityType: 'appointment',
                entityId: $appt->id,
                actor: $approver,
                reason: 'Submitter attempted to approve own appointment',
                outcome: 'denied'
            );
            throw new AccessDeniedHttpException('Separation of duties: appointment submitters cannot approve their own appointments.');
        }

        return DB::transaction(function () use ($approver, $appt, $decision, $reason) {
            if ($decision === 'active') {
                $allowMulti = (bool) SystemSetting::getValue(
                    'allow_multiple_active_appointments',
                    config('agcn.allow_multiple_active_appointments', false)
                );

                if (! $allowMulti) {
                    $hasOtherActive = Appointment::query()
                        ->where('member_id', $appt->member_id)
                        ->where('status', 'active')
                        ->where('id', '!=', $appt->id)
                        ->exists();

                    if ($hasOtherActive) {
                        throw ValidationException::withMessages([
                            'member_id' => ['Current AGCN policy prohibits holding multiple active committee appointments simultaneously.'],
                        ]);
                    }
                }

                // If single-holder executive slot has an incumbent, close previous tenure rather than overwriting (FR-09)
                if ($appt->slot->max_slots === 1) {
                    $incumbents = Appointment::query()
                        ->where('slot_id', $appt->slot_id)
                        ->where('status', 'active')
                        ->where('id', '!=', $appt->id)
                        ->get();

                    foreach ($incumbents as $prior) {
                        $prior->update([
                            'status' => 'closed',
                            'effective_to' => $appt->effective_from,
                            'closed_reason' => "Succeeded by appointment #{$appt->id}: {$reason}",
                        ]);
                        AppointmentHistory::query()->create([
                            'appointment_id' => $prior->id,
                            'action' => 'closed_by_succession',
                            'from_status' => 'active',
                            'to_status' => 'closed',
                            'actor_user_id' => $approver->id,
                            'reason' => "Closed upon approval of successor #{$appt->id}",
                            'created_at' => now(),
                        ]);
                    }
                } else {
                    $currentCount = Appointment::query()
                        ->where('slot_id', $appt->slot_id)
                        ->where('status', 'active')
                        ->count();
                    if ($currentCount >= $appt->slot->max_slots) {
                        throw ValidationException::withMessages([
                            'slot_id' => ['All slots for this committee position are already occupied.'],
                        ]);
                    }
                }
            }

            $oldStatus = $appt->status;
            $appt->update([
                'status' => $decision,
                'approved_by_user_id' => $approver->id,
                'decision_reason' => $reason,
                'decided_at' => now(),
            ]);

            AppointmentHistory::query()->create([
                'appointment_id' => $appt->id,
                'action' => $decision === 'active' ? 'approved' : 'rejected',
                'from_status' => $oldStatus,
                'to_status' => $decision,
                'actor_user_id' => $approver->id,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            AuditService::record(
                action: "appointment.{$decision}",
                entityType: 'appointment',
                entityId: $appt->id,
                actor: $approver,
                reason: $reason,
                metadata: [
                    'member_id' => $appt->member->public_member_id,
                    'position' => $appt->slot->position->code,
                ],
                scopeType: $appt->unit->unit_type,
                scopeUnitId: $appt->unit_id,
            );

            return $appt->fresh(['member', 'slot.position', 'unit', 'submittedBy', 'approvedBy']);
        });
    }
}
