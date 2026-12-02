import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Network,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { notify } from '../../lib/notify';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import { ConfirmationModal } from '../../components/feedback/ConfirmationModal';
import { ModalSheet } from '../../components/ui/ModalSheet';
import { useAuthStore } from '../../store/authStore';
import type {
  AppointmentRecord,
  CommitteeSlotSummary,
  MemberRecord,
} from '../../types/domain';

const TIERS = [
  { key: 'central', label: 'Central Secretariat' },
  { key: 'lga', label: 'LGA Committees' },
  { key: 'ward', label: 'Ward Committees' },
  { key: 'pu', label: 'Polling Unit Committees' },
];

export const CommitteesAndAppointmentsPage: React.FC = () => {
  const { hasPermission } = useAuthStore();
  const [slots, setSlots] = useState<CommitteeSlotSummary[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [activeMembers, setActiveMembers] = useState<MemberRecord[]>([]);
  const [unitTypeFilter, setUnitTypeFilter] = useState('lga');
  const [loading, setLoading] = useState(true);

  const [assignOpen, setAssignOpen] = useState(false);
  const [submittingAssign, setSubmittingAssign] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<number | ''>('');
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [decisionReason, setDecisionReason] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [processingApptId, setProcessingApptId] = useState<number | null>(null);
  const [rejectApptModal, setRejectApptModal] = useState<AppointmentRecord | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [slotsRes, apptRes, memRes] = await Promise.all([
        apiClient.get<{ data: CommitteeSlotSummary[] }>('/committees/slots', {
          params: { unit_type: unitTypeFilter },
        }),
        apiClient.get<{ data: AppointmentRecord[] }>('/appointments'),
        apiClient.get<{ data: MemberRecord[] }>('/members', { params: { status: 'active' } }),
      ]);
      setSlots(slotsRes.data.data);
      setAppointments(apptRes.data.data);
      setActiveMembers(memRes.data.data);
    } catch (err) {
      const msg = extractApiError(err, 'Something went wrong while loading committee data.');
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [unitTypeFilter]);

  const handleProposeAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlotId || !selectedMemberId || submittingAssign) return;
    setSubmittingAssign(true);
    setError(null);
    try {
      const res = await apiClient.post<{
        data: AppointmentRecord;
        conflict_warning?: string | null;
      }>('/appointments', {
        slot_id: selectedSlotId,
        member_id: selectedMemberId,
        effective_from: effectiveFrom,
      });

      if (res.data.conflict_warning) {
        notify.warning('This appointment conflicts with an existing appointment.');
      } else {
        notify.success('Appointment created successfully.');
      }

      setAssignOpen(false);
      setSelectedSlotId('');
      setSelectedMemberId('');
      await loadData();
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to create appointment.'));
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleDecision = async (
    id: number,
    decision: 'active' | 'rejected',
    overrideReason?: string
  ) => {
    if (processingApptId !== null) return;
    const reason = (overrideReason ?? decisionReason[id] ?? '').trim();
    if (!reason) {
      notify.warning('Please enter a reason before approving this appointment.');
      return;
    }
    setProcessingApptId(id);
    setError(null);
    try {
      await apiClient.post(`/appointments/${id}/decision`, { decision, reason });
      if (decision === 'active') {
        notify.success('Appointment approved successfully.');
      } else {
        notify.success('Appointment rejected.');
      }
      setRejectApptModal(null);
      await loadData();
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to update appointment.'));
    } finally {
      setProcessingApptId(null);
    }
  };

  const totalPositions = slots.reduce((sum, s) => sum + s.max_slots, 0);
  const filledPositions = slots.reduce((sum, s) => sum + s.filled_slots, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Committees"
        subtitle="Central Secretariat → LGA → Ward → Polling Unit positions and appointments."
        actions={
          hasPermission('appointments.propose') && (
            <button
              type="button"
              onClick={() => setAssignOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
            >
              <UserPlus className="h-4 w-4" />
              Assign Member
            </button>
          )
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      <div className="flex flex-wrap gap-2">
        {TIERS.map((tier) => (
          <button
            key={tier.key}
            type="button"
            onClick={() => {
              setUnitTypeFilter(tier.key);
              setSelectedSlotId('');
            }}
            className={`min-h-11 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium border transition-colors ${
              unitTypeFilter === tier.key
                ? 'bg-[#FFF4E8] border-[#F28C28] text-[#172B3A] font-semibold'
                : 'bg-white border-slate-200 text-[#667085] hover:bg-slate-50'
            }`}
          >
            {tier.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
        <div>
          <span className="text-[#667085]">Positions in selected level: </span>
          <strong className="font-code text-[#172B3A]">{totalPositions.toLocaleString()}</strong>
        </div>
        <div className="flex gap-4">
          <span>
            Assigned:{' '}
            <strong className="font-code text-[#23965B]">{filledPositions.toLocaleString()}</strong>
          </span>
          <span>
            Vacant:{' '}
            <strong className="font-code text-[#1769AA]">
              {(totalPositions - filledPositions).toLocaleString()}
            </strong>
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#172B3A]">Committee Positions</h2>
              <span className="text-xs text-[#667085]">Showing up to 50</span>
            </div>
            {slots.length === 0 ? (
              <div className="p-6 text-sm text-[#667085]">
                No committee positions visible in your assigned area for this level.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {slots.slice(0, 50).map((s) => (
                  <div
                    key={s.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#172B3A] truncate">
                        {s.position_title}
                      </div>
                      <div className="text-xs text-[#667085] truncate">
                        {s.unit_name} ({s.unit_code})
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-code text-xs font-medium text-[#172B3A]">
                        {s.filled_slots}/{s.max_slots}
                      </span>
                      {s.vacant_slots > 0 && hasPermission('appointments.propose') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSlotId(s.id);
                            setAssignOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#1769AA] hover:bg-[#EBF4FB]"
                        >
                          Assign
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#172B3A]">
                Appointment Requests &amp; History
              </h2>
            </div>
            {appointments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Network}
                  title="No appointments recorded"
                  description="Assign an active member to a committee position to start tracking appointments."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[460px] overflow-y-auto">
                {appointments.map((a) => {
                  const isBusy = processingApptId === a.id;
                  return (
                    <div key={a.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#172B3A] truncate">
                            {a.position_title}
                          </div>
                          <div className="text-xs text-[#667085] truncate">{a.unit_label}</div>
                          <div className="text-xs text-[#172B3A] mt-1">
                            {a.member_name}{' '}
                            <span className="font-code text-[#1769AA]">
                              ({a.public_member_id})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#667085]">
                            Effective {a.effective_from}
                            {a.effective_to ? ` to ${a.effective_to}` : ''}
                          </div>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>

                      {a.conflict_warning && (
                        <div className="rounded-lg bg-[#FFF4E8] p-2.5 text-xs text-[#B45309] flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-[#F28C28] shrink-0 mt-0.5" />
                          <span>{a.conflict_warning}</span>
                        </div>
                      )}

                      {a.status === 'pending_review' && hasPermission('appointments.decide') && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            disabled={isBusy}
                            aria-label="Appointment approval reason"
                            placeholder="Enter approval note..."
                            value={decisionReason[a.id] ?? ''}
                            onChange={(e) =>
                              setDecisionReason((p) => ({ ...p, [a.id]: e.target.value }))
                            }
                            className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDecision(a.id, 'active')}
                              className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#23965B] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBusy ? 'Saving...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setRejectApptModal(a)}
                              className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#C62828] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <ModalSheet
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Member to Committee"
        subtitle="Select a vacant position and an active member."
      >
        <form onSubmit={handleProposeAppointment} className="space-y-4">
          <div>
            <label htmlFor="slot-select" className="block text-sm font-medium text-[#172B3A] mb-1">
              Committee Position
            </label>
            <select
              id="slot-select"
              required
              value={selectedSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value ? Number(e.target.value) : '')}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select position...</option>
              {slots.slice(0, 200).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.unit_name} ({s.unit_code}) — {s.position_title} ({s.filled_slots}/
                  {s.max_slots})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="member-select"
              className="block text-sm font-medium text-[#172B3A] mb-1"
            >
              Active Member
            </label>
            <select
              id="member-select"
              required
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select active member...</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.public_member_id}) — {m.ward.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="eff-date" className="block text-sm font-medium text-[#172B3A] mb-1">
              Effective Start Date
            </label>
            <input
              id="eff-date"
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submittingAssign}
              onClick={() => setAssignOpen(false)}
              className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-[#172B3A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAssign}
              className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60"
            >
              {submittingAssign ? 'Submitting...' : 'Submit Assignment'}
            </button>
          </div>
        </form>
      </ModalSheet>

      <ConfirmationModal
        open={Boolean(rejectApptModal)}
        title="Reject Appointment?"
        description={`Are you sure you want to reject ${rejectApptModal?.member_name}'s appointment to ${rejectApptModal?.position_title}?`}
        confirmLabel="Reject Appointment"
        variant="danger"
        requireReason
        reasonLabel="Reason for rejection"
        loading={processingApptId !== null}
        onCancel={() => setRejectApptModal(null)}
        onConfirm={(reason) => {
          if (rejectApptModal) {
            return handleDecision(rejectApptModal.id, 'rejected', reason);
          }
        }}
      />
    </div>
  );
};
