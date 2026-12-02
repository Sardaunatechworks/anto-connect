import React, { useEffect, useState } from 'react';
import { History, UserCheck, ShieldCheck } from 'lucide-react';
import { apiClient, extractApiError, extractFieldErrors } from '../../lib/api';
import { notify } from '../../lib/notify';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import { FormError } from '../../components/feedback/FormError';
import { useAuthStore } from '../../store/authStore';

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

const ACTION_LABELS: Record<string, string> = {
  'auth.login_succeeded': 'User signed in',
  'auth.login_failed': 'Failed sign-in attempt',
  'auth.logout': 'User signed out',
  'auth.mfa_challenged': 'Verification code requested',
  'auth.mfa_verified': 'Verification code confirmed',
  'auth.locked_out': 'Account temporarily locked',
  'authz.denied': 'Unauthorized action blocked',
  'authz.scope_violation': 'Out-of-area access blocked',
  'member.registered': 'Member registered',
  'member.submitted_with_duplicate_signal': 'Member submitted for duplicate check',
  'member.review_approved': 'Member approved',
  'member.review_returned_for_correction': 'Member returned for correction',
  'member.review_rejected': 'Member rejected',
  'member.status_changed': 'Membership status updated',
  'review.self_approval_blocked': 'Self-approval attempt blocked',
  'appointment.proposed': 'Appointment submitted',
  'appointment.active': 'Appointment approved',
  'appointment.rejected': 'Appointment rejected',
  'appointment.self_approval_blocked': 'Approval attempt blocked',
  'card.issued': 'ID card generated',
  'card.reissued': 'ID card reissued',
  'card.revoked': 'ID card revoked',
  'card.pdf_downloaded': 'ID card PDF downloaded',
  'card.bulk_issue_executed': 'Multiple ID cards generated',
  'export.members_csv': 'Member roster exported',
  'activity.recorded': 'Meeting or activity recorded',
  'role.granted': 'User role assigned',
  'role.self_elevation_blocked': 'Self-role elevation blocked',
  'security.break_glass_activated': 'Emergency access activated',
  'privacy.request_logged': 'Privacy request logged',
  'settings.ward_slots_updated': 'Committee slot settings updated',
};

function formatEventDescription(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const GovernanceAdminPage: React.FC = () => {
  const { user, hasPermission } = useAuthStore();
  const [tab, setTab] = useState<'history' | 'privacy' | 'roles'>('history');
  const [auditEvents, setAuditEvents] = useState<AuditRow[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRow[]>([]);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [loading, setLoading] = useState(true);

  const [privMemberId, setPrivMemberId] = useState('');
  const [privType, setPrivType] = useState('locate');
  const [privReason, setPrivReason] = useState('');
  const [privFieldErrors, setPrivFieldErrors] = useState<Record<string, string>>({});
  const [submittingPriv, setSubmittingPriv] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [aRes, pRes] = await Promise.all([
        hasPermission('governance.audit')
          ? apiClient.get<{ data: AuditRow[] }>('/governance/audit-events')
          : Promise.resolve({ data: { data: [] } }),
        hasPermission('governance.privacy_requests')
          ? apiClient.get<{ data: PrivacyRow[] }>('/governance/privacy-requests')
          : Promise.resolve({ data: { data: [] } }),
      ]);
      setAuditEvents(aRes.data.data);
      setPrivacyRequests(pRes.data.data);
    } catch (err) {
      const msg = extractApiError(err, 'Something went wrong while loading administration data.');
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreatePrivacyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingPriv) return;
    setSubmittingPriv(true);
    setError(null);
    setPrivFieldErrors({});
    try {
      await apiClient.post('/governance/privacy-requests', {
        public_member_id: privMemberId.trim(),
        request_type: privType,
        reason: privReason.trim(),
      });
      setPrivMemberId('');
      setPrivReason('');
      notify.success('Privacy request logged successfully.');
      await loadData();
    } catch (err) {
      setPrivFieldErrors(extractFieldErrors(err));
      notify.error(extractApiError(err, 'Unable to log privacy request.'));
    } finally {
      setSubmittingPriv(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administration"
        subtitle="Review activity history, manage privacy requests, and inspect assigned roles."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium border ${
            tab === 'history'
              ? 'bg-[#FFF4E8] border-[#F28C28] text-[#172B3A] font-semibold'
              : 'bg-white border-slate-200 text-[#667085] hover:bg-slate-50'
          }`}
        >
          <History className="h-4 w-4" />
          Activity History
        </button>
        <button
          type="button"
          onClick={() => setTab('privacy')}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium border ${
            tab === 'privacy'
              ? 'bg-[#FFF4E8] border-[#F28C28] text-[#172B3A] font-semibold'
              : 'bg-white border-slate-200 text-[#667085] hover:bg-slate-50'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          Privacy Requests
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium border ${
            tab === 'roles'
              ? 'bg-[#FFF4E8] border-[#F28C28] text-[#172B3A] font-semibold'
              : 'bg-white border-slate-200 text-[#667085] hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Roles &amp; Permissions
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <>
          {tab === 'history' && (
            <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#172B3A]">
                  Recent Activity History ({auditEvents.length})
                </h2>
                <label className="inline-flex items-center gap-2 text-xs text-[#667085] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTechnicalDetails}
                    onChange={(e) => setShowTechnicalDetails(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Show technical event codes
                </label>
              </div>

              {auditEvents.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={History}
                    title="No activity history available"
                    description="Authorized system events will appear here as administrators perform actions."
                  />
                </div>
              ) : (
                <>
                  {/* Mobile View */}
                  <div className="sm:hidden divide-y divide-slate-200">
                    {auditEvents.map((ev) => (
                      <div key={ev.id} className="p-4 space-y-1">
                        <div className="font-medium text-sm text-[#172B3A]">
                          {formatEventDescription(ev.action)}
                        </div>
                        <div className="text-xs text-[#667085]">
                          {ev.actor_name} &bull; {new Date(ev.created_at).toLocaleString()}
                        </div>
                        {ev.reason && <div className="text-xs text-[#667085]">{ev.reason}</div>}
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                        <tr>
                          <th className="px-5 py-3">Date &amp; Time</th>
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Activity</th>
                          <th className="px-4 py-3">Details</th>
                          {showTechnicalDetails && <th className="px-5 py-3">Event Code</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {auditEvents.map((ev) => (
                          <tr key={ev.id} className="hover:bg-slate-50/80">
                            <td className="px-5 py-3 text-xs text-[#667085] whitespace-nowrap">
                              {new Date(ev.created_at).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-xs font-medium text-[#172B3A]">
                              {ev.actor_name}
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold text-[#1769AA]">
                              {formatEventDescription(ev.action)}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#667085]">
                              {ev.reason ?? ev.outcome}
                            </td>
                            {showTechnicalDetails && (
                              <td className="px-5 py-3 font-code text-[11px] text-[#667085]">
                                {ev.action}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreatePrivacyRequest}
                className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-3"
              >
                <h2 className="text-sm font-semibold text-[#172B3A]">Log a Privacy Request</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <input
                      type="text"
                      required
                      disabled={submittingPriv}
                      aria-label="Member ID"
                      value={privMemberId}
                      onChange={(e) => setPrivMemberId(e.target.value)}
                      placeholder="Member ID (e.g. AGCN-...)"
                      className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-code"
                    />
                    <FormError message={privFieldErrors.public_member_id} />
                  </div>
                  <select
                    aria-label="Request type"
                    disabled={submittingPriv}
                    value={privType}
                    onChange={(e) => setPrivType(e.target.value)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="locate">Locate Member Record</option>
                    <option value="correct">Update Information</option>
                    <option value="export">Export Member Data</option>
                    <option value="restrict">Restrict Processing</option>
                    <option value="erase">Remove Member Data</option>
                  </select>
                  <div>
                    <input
                      type="text"
                      required
                      disabled={submittingPriv}
                      aria-label="Request notes"
                      value={privReason}
                      onChange={(e) => setPrivReason(e.target.value)}
                      placeholder="Request details..."
                      className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <FormError message={privFieldErrors.reason} />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submittingPriv}
                  className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60"
                >
                  {submittingPriv ? 'Submitting...' : 'Submit Request'}
                </button>
              </form>

              <div className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs">
                {privacyRequests.length === 0 ? (
                  <p className="text-sm text-[#667085]">No privacy requests logged.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {privacyRequests.map((pr) => (
                      <div
                        key={pr.id}
                        className="py-3 flex items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <span className="font-code font-medium text-[#1769AA]">
                            {pr.public_member_id}
                          </span>{' '}
                          &bull; <span className="capitalize">{pr.request_type}</span> —{' '}
                          <span className="text-[#667085]">{pr.reason}</span>
                        </div>
                        <StatusBadge status={pr.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'roles' && (
            <div className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
              <h2 className="text-sm font-semibold text-[#172B3A]">Your Assigned Roles &amp; Areas</h2>
              <div className="divide-y divide-slate-100">
                {user?.grants?.map((g) => (
                  <div key={g.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-semibold text-[#172B3A]">{g.role_name}</div>
                      <div className="text-xs text-[#667085]">
                        Assigned Area:{' '}
                        {g.scope_unit_name
                          ? `${g.scope_unit_name} (${g.scope_unit_code})`
                          : 'All AGCN Areas'}
                      </div>
                    </div>
                    <StatusBadge status="active" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
