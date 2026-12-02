import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Network,
  ClipboardCheck,
  CreditCard,
  ArrowRight,
  CalendarDays,
  Plus,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import type { DashboardSummary } from '../../types/domain';
import { PageHeader } from '../../components/ui/PageHeader';
import { SummaryCard } from '../../components/ui/SummaryCard';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ToastBanner } from '../../components/ui/ToastBanner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuthStore } from '../../store/authStore';

interface RecentActivity {
  id: number;
  title: string;
  activity_date: string;
  unit_label: string;
  aggregate_attendance: number | null;
}

export const DashboardPage: React.FC = () => {
  const { user, hasPermission } = useAuthStore();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activities, setActivities] = useState<RecentActivity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get<{ data: DashboardSummary }>('/dashboard/summary'),
      hasPermission('activities.view')
        ? apiClient.get<{ data: RecentActivity[] }>('/activities').catch(() => ({ data: { data: [] } }))
        : Promise.resolve({ data: { data: [] } }),
    ])
      .then(([dashRes, actRes]) => {
        setSummary(dashRes.data.data);
        setActivities(actRes.data.data.slice(0, 5));
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [hasPermission]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" subtitle="Loading your assigned area summary..." />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="space-y-4">
        <PageHeader title="Dashboard" />
        <ToastBanner type="error" message={error ?? 'Unable to load dashboard data.'} />
      </div>
    );
  }

  const awaitingApprovalCount =
    summary.queues.pending_member_reviews +
    summary.queues.pending_duplicate_cases +
    summary.queues.pending_appointments;

  const totalMembersInScope = Object.values(summary.members_by_status).reduce(
    (sum, n) => sum + n,
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name?.split(' ')[0] ?? 'Coordinator'}`}
        subtitle={`Assigned Area: ${summary.scope_label}`}
        actions={
          <>
            {hasPermission('members.create') && (
              <Link
                to="/members?register=1"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
              >
                <Plus className="h-4 w-4" />
                Register Member
              </Link>
            )}
            {hasPermission('reviews.view') && (
              <Link
                to="/reviews"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-slate-50"
              >
                Review Queue ({awaitingApprovalCount})
              </Link>
            )}
          </>
        }
      />

      {/* 4 Core Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Active Members"
          value={summary.unique_active_members.toLocaleString()}
          helper={
            totalMembersInScope === 0
              ? 'No members registered yet'
              : `${totalMembersInScope.toLocaleString()} total records`
          }
          icon={Users}
          accent="green"
        />
        <SummaryCard
          label="Committee Positions"
          value={`${summary.committee_capacity.filled_active_slots.toLocaleString()} / ${summary.committee_capacity.total_configured_slots.toLocaleString()}`}
          helper={`${summary.committee_capacity.vacant_slots.toLocaleString()} vacant positions`}
          icon={Network}
          accent="blue"
        />
        <SummaryCard
          label="Awaiting Approval"
          value={awaitingApprovalCount.toLocaleString()}
          helper={`${summary.queues.pending_member_reviews} applications, ${summary.queues.pending_appointments} appointments`}
          icon={ClipboardCheck}
          accent="orange"
        />
        <SummaryCard
          label="Active ID Cards"
          value={(summary.cards_by_status.active ?? 0).toLocaleString()}
          helper="Verified membership cards"
          icon={CreditCard}
          accent="blue"
        />
      </div>

      {/* Empty State CTA when no members exist yet */}
      {totalMembersInScope === 0 && (
        <EmptyState
          icon={Users}
          title="No members registered yet"
          description="Register your first member in this assigned area to begin membership approvals, committee appointments, and ID card issuance."
          action={
            hasPermission('members.create') ? (
              <Link
                to="/members?register=1"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
              >
                <Plus className="h-4 w-4" />
                Register Member
              </Link>
            ) : undefined
          }
        />
      )}

      {/* LGA Overview + Pending & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LGA Overview (2 cols on desktop) */}
        <div className="lg:col-span-2 rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-[#172B3A]">LGA Overview</h2>
            <Link
              to="/locations"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1769AA] hover:underline"
            >
              View Locations <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {summary.lga_breakdown.length === 0 ? (
            <div className="p-6 text-sm text-[#667085]">No LGA summary available for your role.</div>
          ) : (
            <>
              {/* Mobile cards (< 640px) */}
              <div className="sm:hidden divide-y divide-slate-200">
                {summary.lga_breakdown.map((row) => (
                  <div key={row.lga_code} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#172B3A]">{row.lga_name}</span>
                      <span className="text-xs font-code text-[#667085]">{row.lga_code}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-[#667085]">Wards / PUs</div>
                        <div className="font-medium font-code text-[#172B3A]">
                          {row.ward_count} / {row.pu_count}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#667085]">Active</div>
                        <div className="font-semibold font-code text-[#23965B]">
                          {row.active_members.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#667085]">Positions</div>
                        <div className="font-medium font-code text-[#172B3A]">
                          {row.filled_slots}/{row.total_slots.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet table (>= 640px) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                    <tr>
                      <th className="px-5 py-3">LGA</th>
                      <th className="px-4 py-3">Wards</th>
                      <th className="px-4 py-3">Polling Units</th>
                      <th className="px-4 py-3">Active Members</th>
                      <th className="px-5 py-3">Positions Filled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {summary.lga_breakdown.map((row) => (
                      <tr key={row.lga_code} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-medium text-[#172B3A]">
                          {row.lga_name}
                        </td>
                        <td className="px-4 py-3.5 font-code text-[#667085]">{row.ward_count}</td>
                        <td className="px-4 py-3.5 font-code text-[#667085]">{row.pu_count}</td>
                        <td className="px-4 py-3.5 font-code font-semibold text-[#23965B]">
                          {row.active_members.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 font-code text-[#172B3A]">
                          {row.filled_slots.toLocaleString()} / {row.total_slots.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Pending Actions & Recent Activities */}
        <div className="space-y-6">
          <div className="rounded-xl bg-white border border-slate-200 shadow-2xs p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#172B3A]">Pending Actions</h2>
            <div className="space-y-2 text-sm">
              <Link
                to="/reviews"
                className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 hover:bg-slate-100"
              >
                <span className="text-[#172B3A]">Applications awaiting review</span>
                <span className="font-code font-semibold text-[#D97719]">
                  {summary.queues.pending_member_reviews}
                </span>
              </Link>
              <Link
                to="/reviews"
                className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 hover:bg-slate-100"
              >
                <span className="text-[#172B3A]">Possible duplicate checks</span>
                <span className="font-code font-semibold text-[#D97719]">
                  {summary.queues.pending_duplicate_cases}
                </span>
              </Link>
              <Link
                to="/committees"
                className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 hover:bg-slate-100"
              >
                <span className="text-[#172B3A]">Pending appointments</span>
                <span className="font-code font-semibold text-[#1769AA]">
                  {summary.queues.pending_appointments}
                </span>
              </Link>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 shadow-2xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#172B3A]">Recent Activities</h2>
              <Link
                to="/operations"
                className="text-xs font-medium text-[#1769AA] hover:underline"
              >
                All
              </Link>
            </div>
            {activities.length === 0 ? (
              <p className="text-xs text-[#667085] py-2">No coordination activities recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {activities.map((act) => (
                  <li key={act.id} className="py-2.5 flex items-start gap-2.5">
                    <CalendarDays className="h-4 w-4 text-[#1769AA] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#172B3A] truncate">{act.title}</div>
                      <div className="text-[11px] text-[#667085]">
                        {act.activity_date} &bull; {act.unit_label}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Membership Summary */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-2xs p-5">
        <h2 className="text-base font-semibold text-[#172B3A] mb-3">Membership Summary</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            { key: 'draft', label: 'Draft' },
            { key: 'submitted', label: 'Submitted' },
            { key: 'needs_correction', label: 'Correction' },
            { key: 'active', label: 'Active' },
            { key: 'suspended', label: 'Suspended' },
            { key: 'expired', label: 'Expired' },
            { key: 'withdrawn_archived', label: 'Archived' },
            { key: 'rejected', label: 'Rejected' },
          ].map((item) => (
            <div
              key={item.key}
              className="rounded-lg bg-[#F7F9FC] p-3 border border-slate-200/80"
            >
              <div className="text-xs text-[#667085] truncate">{item.label}</div>
              <div className="mt-1 text-lg font-semibold font-code text-[#172B3A]">
                {(summary.members_by_status[item.key] ?? 0).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
