import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Network,
  ClipboardCheck,
  CreditCard,
  ArrowRight,
  Building2,
  AlertCircle,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import type { DashboardSummary } from '../../types/domain';

export const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ data: DashboardSummary }>('/dashboard/summary')
      .then((res) => setSummary(res.data.data))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm font-medium text-slate-600">
        Loading scoped administrative summary...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-xl bg-red-50 p-4 text-sm text-red-800 border border-red-200 flex items-center gap-2">
        <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
        <span>{error ?? 'Unable to load dashboard summary.'}</span>
      </div>
    );
  }

  const slotFillPct =
    summary.committee_capacity.total_configured_slots > 0
      ? Math.round(
          (summary.committee_capacity.filled_active_slots /
            summary.committee_capacity.total_configured_slots) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Administrative Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Active Data Scope:{' '}
            <span className="font-semibold text-[#0f4c81]">{summary.scope_label}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/members?register=1"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#d95d00] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#b84a00]"
          >
            + Register Member
          </Link>
          <Link
            to="/reviews"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0f4c81] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#092c4c]"
          >
            Review Queues ({summary.queues.pending_member_reviews + summary.queues.pending_duplicate_cases})
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid — Explicitly distinguishing Unique Members from Position Capacity (SRS §2 & FR-05) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200 border-l-4 border-l-[#157347]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Unique Active Members
            </span>
            <Users className="h-5 w-5 text-[#157347]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 font-code">
            {summary.unique_active_members.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Distinct verified people (not position slots)
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200 border-l-4 border-l-[#0f4c81]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Committee Positions
            </span>
            <Network className="h-5 w-5 text-[#0f4c81]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 font-code">
            {summary.committee_capacity.filled_active_slots.toLocaleString()}{' '}
            <span className="text-base font-semibold text-slate-500">
              / {summary.committee_capacity.total_configured_slots.toLocaleString()}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {slotFillPct}% filled ({summary.committee_capacity.ward_slots_per_unit}-slot Ward config)
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200 border-l-4 border-l-[#d95d00]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pending Human Reviews
            </span>
            <ClipboardCheck className="h-5 w-5 text-[#d95d00]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 font-code">
            {(
              summary.queues.pending_member_reviews +
              summary.queues.pending_duplicate_cases +
              summary.queues.pending_appointments
            ).toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {summary.queues.pending_member_reviews} reg • {summary.queues.pending_duplicate_cases}{' '}
            duplicate • {summary.queues.pending_appointments} appt
          </p>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200 border-l-4 border-l-sky-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active CR80 ID Cards
            </span>
            <CreditCard className="h-5 w-5 text-sky-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 font-code">
            {(summary.cards_by_status.active ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {(summary.cards_by_status.revoked ?? 0) + (summary.cards_by_status.replaced ?? 0)}{' '}
            revoked/replaced in history
          </p>
        </div>
      </div>

      {/* LGA Breakdown Table / Cards */}
      <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#0f4c81]" />
            <h2 className="text-base font-bold text-slate-900">
              Scoped Local Government Breakdown
            </h2>
          </div>
          <Link
            to="/committees"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c81] hover:underline"
          >
            Manage Structure <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-3">LGA</th>
                <th className="px-3 py-3">Wards</th>
                <th className="px-3 py-3">Polling Units (Verified / Total)</th>
                <th className="px-3 py-3">Active Members</th>
                <th className="px-3 py-3">Position Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {summary.lga_breakdown.map((row) => (
                <tr key={row.lga_code} className="hover:bg-slate-50">
                  <td className="px-3 py-3 font-semibold text-slate-900">
                    <span className="font-code text-xs text-slate-500 mr-1.5">{row.lga_code}</span>
                    {row.lga_name}
                  </td>
                  <td className="px-3 py-3 font-code">{row.ward_count}</td>
                  <td className="px-3 py-3 font-code">
                    {row.verified_pu_count} / {row.pu_count}
                    {row.verified_pu_count < row.pu_count && (
                      <span className="ml-2 text-xs text-amber-800 font-sans">
                        ({row.pu_count - row.verified_pu_count} pending OD-07)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 font-code font-semibold text-[#157347]">
                    {row.active_members.toLocaleString()}
                  </td>
                  <td className="px-3 py-3 font-code">
                    {row.filled_slots.toLocaleString()} / {row.total_slots.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Membership Status Breakdown */}
      <div className="rounded-xl bg-white p-5 shadow-xs border border-slate-200">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Scoped Membership Lifecycle Counts
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            'draft',
            'submitted',
            'needs_correction',
            'active',
            'suspended',
            'expired',
            'withdrawn_archived',
            'rejected',
          ].map((st) => (
            <div key={st} className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <div className="text-[11px] font-semibold uppercase text-slate-600 truncate">
                {st.replace(/_/g, ' ')}
              </div>
              <div className="mt-1 text-xl font-extrabold font-code text-slate-900">
                {(summary.members_by_status[st] ?? 0).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
