import React, { useEffect, useState } from 'react';
import { ShieldAlert, FileSearch, Settings, UserCheck } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface AuditRow {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_name: string;
  scope_label: string | null;
  reason: string | null;
  outcome: string;
  event_hash: string;
  created_at: string;
}

interface PrivacyRow {
  id: number;
  public_member_id: string;
  request_type: string;
  status: string;
  reason: string;
  created_at: string;
}

export const GovernanceAdminPage: React.FC = () => {
  const [tab, setTab] = useState<'audit' | 'privacy' | 'settings'>('audit');
  const [auditEvents, setAuditEvents] = useState<AuditRow[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRow[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [wardSlots, setWardSlots] = useState<number>(5);

  const [privMemberId, setPrivMemberId] = useState('');
  const [privType, setPrivType] = useState('locate');
  const [privReason, setPrivReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadGovernance = async () => {
    try {
      const [aRes, pRes, sRes] = await Promise.all([
        apiClient.get<{ data: AuditRow[] }>('/governance/audit-events'),
        apiClient.get<{ data: PrivacyRow[] }>('/governance/privacy-requests'),
        apiClient.get<{ data: Record<string, unknown> }>('/governance/settings'),
      ]);
      setAuditEvents(aRes.data.data);
      setPrivacyRequests(pRes.data.data);
      setSettings(sRes.data.data);
      if (typeof sRes.data.data.ward_committee_slots === 'number') {
        setWardSlots(sRes.data.data.ward_committee_slots);
      }
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    loadGovernance();
  }, []);

  const handleCreatePrivacyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/governance/privacy-requests', {
        public_member_id: privMemberId.trim(),
        request_type: privType,
        reason: privReason.trim(),
      });
      setPrivMemberId('');
      setPrivReason('');
      setMessage('NDPA Data-Subject Privacy Request logged and queued for resolution (FR-22).');
      await loadGovernance();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleUpdateWardSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/governance/settings', {
        ward_committee_slots: wardSlots,
      });
      setMessage(
        `OD-01 Ward Committee Slot Configuration updated to ${wardSlots} positions (${
          wardSlots === 5 ? '6,943' : '6,965'
        } total AGCN capacity).`
      );
      await loadGovernance();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Governance, Tamper-Evident Audit &amp; NDPA Privacy Center
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Append-only hash-chained security events (FR-19), data-subject rights handling (FR-22),
          and sponsor decision configuration (FR-21, OD-01..OD-08).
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

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'audit' ? 'bg-[#0f4c81] text-white' : 'bg-white text-slate-700 border border-slate-300'
          }`}
        >
          <FileSearch className="h-4 w-4" />
          Append-Only Audit Ledger ({auditEvents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('privacy')}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'privacy' ? 'bg-[#0f4c81] text-white' : 'bg-white text-slate-700 border border-slate-300'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          NDPA Privacy Requests ({privacyRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'settings' ? 'bg-[#0f4c81] text-white' : 'bg-white text-slate-700 border border-slate-300'
          }`}
        >
          <Settings className="h-4 w-4" />
          Sponsor Decision Settings (OD-01..OD-08)
        </button>
      </div>

      {tab === 'audit' && (
        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-bold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Time (UTC)</th>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Action / Entity</th>
                <th className="px-3 py-2.5">Reason / Outcome</th>
                <th className="px-3 py-2.5">Chain Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-code text-slate-600">
                    {new Date(ev.created_at).toISOString().replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{ev.actor_name}</td>
                  <td className="px-3 py-2.5">
                    <span className="font-bold text-[#0f4c81]">{ev.action}</span>{' '}
                    <span className="text-slate-500">
                      ({ev.entity_type} {ev.entity_id ?? ''})
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {ev.outcome}
                    {ev.reason ? ` — ${ev.reason}` : ''}
                  </td>
                  <td className="px-3 py-2.5 font-code text-[11px] text-slate-500">
                    {ev.event_hash.slice(0, 14)}&hellip;
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreatePrivacyRequest}
            className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#d95d00]" />
              Log NDPA Data-Subject Rights Request (FR-22)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                aria-label="Member ID"
                value={privMemberId}
                onChange={(e) => setPrivMemberId(e.target.value)}
                placeholder="Public Member ID (e.g. AGCN-...)"
                className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-code"
              />
              <select
                aria-label="Privacy request type"
                value={privType}
                onChange={(e) => setPrivType(e.target.value)}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="locate">Locate Record</option>
                <option value="correct">Rectify / Correct Data</option>
                <option value="export">Subject Access Export</option>
                <option value="restrict">Restrict Processing</option>
                <option value="erase">Erase Personal Data</option>
              </select>
              <input
                type="text"
                required
                aria-label="Request details"
                value={privReason}
                onChange={(e) => setPrivReason(e.target.value)}
                placeholder="Verified requester & reference details..."
                className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-11 rounded-lg bg-[#157347] px-4 py-2 text-xs font-bold text-white"
            >
              Record Privacy Request
            </button>
          </form>

          <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-2">
            {privacyRequests.length === 0 ? (
              <p className="text-sm text-slate-600">No privacy requests logged.</p>
            ) : (
              privacyRequests.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between border-b border-slate-100 py-2 text-xs"
                >
                  <div>
                    <span className="font-code font-bold text-[#0f4c81]">
                      {pr.public_member_id}
                    </span>{' '}
                    &bull; <span className="uppercase font-semibold">{pr.request_type}</span> —{' '}
                    {pr.reason}
                  </div>
                  <StatusBadge status={pr.status} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleUpdateWardSlots}
          className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            Data-Driven Sponsor Governance Configuration
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label htmlFor="od01-select" className="block font-bold text-slate-700 mb-1">
                OD-01: Ward Committee Positions per Ward
              </label>
              <select
                id="od01-select"
                value={wardSlots}
                onChange={(e) => setWardSlots(Number(e.target.value))}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value={5}>5 Positions Baseline (Total AGCN Slots = 6,943)</option>
                <option value={6}>6 Positions Alternative (Total AGCN Slots = 6,965)</option>
              </select>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">OD-03 NIN Gate Status</div>
              <div className="text-slate-600">
                Current value:{' '}
                <span className="font-code font-bold">
                  {String(settings.nin_collection_enabled ?? false)}
                </span>{' '}
                (Hard-locked off until DPIA legal sign-off).
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-[#d95d00] px-5 py-2 text-xs font-bold text-white"
          >
            Save Sponsor Configuration &amp; Recompute Slots
          </button>
        </form>
      )}
    </div>
  );
};
