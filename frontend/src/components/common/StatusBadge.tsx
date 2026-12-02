import React from 'react';

const STYLES: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-800 ring-emerald-600/30',
  verified: 'bg-emerald-50 text-emerald-800 ring-emerald-600/30',
  approved: 'bg-emerald-50 text-emerald-800 ring-emerald-600/30',
  submitted: 'bg-sky-50 text-sky-800 ring-sky-600/30',
  pending: 'bg-amber-50 text-amber-900 ring-amber-600/30',
  pending_review: 'bg-amber-50 text-amber-900 ring-amber-600/30',
  needs_correction: 'bg-orange-50 text-orange-900 ring-orange-600/30',
  unverified_placeholder: 'bg-orange-50 text-orange-900 ring-orange-600/30',
  returned: 'bg-orange-50 text-orange-900 ring-orange-600/30',
  draft: 'bg-slate-100 text-slate-700 ring-slate-500/30',
  closed: 'bg-slate-100 text-slate-700 ring-slate-500/30',
  replaced: 'bg-slate-100 text-slate-700 ring-slate-500/30',
  withdrawn_archived: 'bg-slate-100 text-slate-700 ring-slate-500/30',
  suspended: 'bg-red-50 text-red-800 ring-red-600/30',
  revoked: 'bg-red-50 text-red-800 ring-red-600/30',
  rejected: 'bg-red-50 text-red-800 ring-red-600/30',
  expired: 'bg-rose-50 text-rose-800 ring-rose-600/30',
};

const LABELS: Record<string, string> = {
  needs_correction: 'Needs Correction',
  withdrawn_archived: 'Withdrawn / Archived',
  pending_review: 'Pending Review',
  unverified_placeholder: 'Unverified (OD-07)',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const key = status.toLowerCase();
  const cls = STYLES[key] ?? 'bg-slate-100 text-slate-800 ring-slate-500/20';
  const label = LABELS[key] ?? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}
    >
      {label}
    </span>
  );
};
