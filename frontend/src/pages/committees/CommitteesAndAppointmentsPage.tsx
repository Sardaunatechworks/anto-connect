import React, { useEffect, useState } from 'react';
import { UserPlus, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type {
  AppointmentRecord,
  CommitteeSlotSummary,
  MemberRecord,
} from '../../types/domain';

export const CommitteesAndAppointmentsPage: React.FC = () => {
  const [slots, setSlots] = useState<CommitteeSlotSummary[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [activeMembers, setActiveMembers] = useState<MemberRecord[]>([]);
  const [unitTypeFilter, setUnitTypeFilter] = useState('lga');
  const [selectedSlotId, setSelectedSlotId] = useState<number | ''>('');
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [decisionReason, setDecisionReason] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = async () => {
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
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    loadData();
  }, [unitTypeFilter]);

  const handleProposeAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlotId || !selectedMemberId) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post<{
        data: AppointmentRecord;
        conflict_warning?: string | null;
      }>('/appointments', {
        slot_id: selectedSlotId,
        member_id: selectedMemberId,
        effective_from: effectiveFrom,
      });
      setMessage(
        res.data.conflict_warning
          ? `Appointment submitted with conflict warning: ${res.data.conflict_warning}`
          : 'Committee appointment submitted for reviewer approval (FR-09).'
      );
      setSelectedSlotId('');
      setSelectedMemberId('');
      await loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleDecision = async (id: number, decision: 'active' | 'rejected') => {
    const reason = (decisionReason[id] ?? '').trim();
    if (!reason) {
      setError('Please enter a decision reason before approving or rejecting an appointment.');
      return;
    }
    setError(null);
    try {
      await apiClient.post(`/appointments/${id}/decision`, { decision, reason });
      setMessage(`Appointment #${id} ${decision === 'active' ? 'approved' : 'rejected'}.`);
      await loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Committee Structure &amp; Appointments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Data-driven position catalogue across Central Secretariat, LGAs, Wards, and Polling Units.
          Previous assignments close with history rather than overwriting (FR-06, FR-09, OD-01).
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 border border-red-200">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 border border-emerald-200">
          {message}
        </div>
      )}

      {/* Submit New Appointment */}
      <form
        onSubmit={handleProposeAppointment}
        className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-[#0f4c81]" />
          Propose Committee Appointment
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="tier-filter" className="block text-xs font-bold text-slate-700 mb-1">
              Committee Tier
            </label>
            <select
              id="tier-filter"
              value={unitTypeFilter}
              onChange={(e) => {
                setUnitTypeFilter(e.target.value);
                setSelectedSlotId('');
              }}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="central">Central Secretariat (2 slots)</option>
              <option value="lga">LGA Committees (3 slots each)</option>
              <option value="ward">Ward Committees (OD-01 Configurable)</option>
              <option value="pu">Polling Unit Committees (15 slots each)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="slot-select" className="block text-xs font-bold text-slate-700 mb-1">
              Position Slot
            </label>
            <select
              id="slot-select"
              required
              value={selectedSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value ? Number(e.target.value) : '')}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select unit &amp; position slot...</option>
              {slots.slice(0, 200).map((s) => (
                <option key={s.id} value={s.id}>
                  [{s.unit_code} {s.unit_name}] {s.position_title} ({s.filled_slots}/{s.max_slots}{' '}
                  filled)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="eff-date" className="block text-xs font-bold text-slate-700 mb-1">
              Effective From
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
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1 w-full">
            <label htmlFor="member-select" className="block text-xs font-bold text-slate-700 mb-1">
              Eligible Active Member
            </label>
            <select
              id="member-select"
              required
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select approved active member...</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.public_member_id} — {m.full_name} ({m.polling_unit.display_label})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-[#d95d00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b84a00]"
          >
            Submit Appointment
          </button>
        </div>
      </form>

      {/* Appointments Register & Approval Queue */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Appointments Ledger &amp; Pending Approvals
        </h2>
        {appointments.length === 0 ? (
          <p className="text-sm text-slate-600">No appointments recorded in current scope yet.</p>
        ) : (
          <div className="space-y-3">
            {appointments.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{a.position_title}</span>{' '}
                    <span className="text-xs font-code text-slate-600">({a.unit_label})</span>
                    <div className="text-xs text-slate-700 mt-0.5">
                      Appointee: <span className="font-semibold">{a.member_name}</span>{' '}
                      <span className="font-code text-[#0f4c81]">{a.public_member_id}</span> &bull;
                      Effective {a.effective_from}
                      {a.effective_to ? ` to ${a.effective_to}` : ''}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                {a.conflict_warning && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 border border-amber-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Conflict Signal: {a.conflict_warning}</span>
                  </div>
                )}

                {a.status === 'pending_review' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      aria-label="Appointment approval or rejection reason"
                      placeholder="Enter approval/rejection reason (Submitter cannot self-approve)..."
                      value={decisionReason[a.id] ?? ''}
                      onChange={(e) =>
                        setDecisionReason((p) => ({ ...p, [a.id]: e.target.value }))
                      }
                      className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleDecision(a.id, 'active')}
                      className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#157347] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(a.id, 'rejected')}
                      className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
