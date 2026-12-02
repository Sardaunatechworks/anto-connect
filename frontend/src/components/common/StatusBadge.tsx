import React from 'react';

const STYLES: Record<string, string> = {
  active: 'bg-[#ECF8F1] text-[#1B7A49] ring-[#23965B]/25',
  verified: 'bg-[#ECF8F1] text-[#1B7A49] ring-[#23965B]/25',
  approved: 'bg-[#ECF8F1] text-[#1B7A49] ring-[#23965B]/25',
  submitted: 'bg-[#EBF4FB] text-[#1769AA] ring-[#1769AA]/25',
  pending: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  pending_review: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  needs_correction: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  unverified_placeholder: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  returned: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  returned_for_correction: 'bg-[#FFF4E8] text-[#B45309] ring-[#F28C28]/35',
  draft: 'bg-slate-100 text-[#667085] ring-slate-300',
  closed: 'bg-slate-100 text-[#667085] ring-slate-300',
  replaced: 'bg-slate-100 text-[#667085] ring-slate-300',
  withdrawn_archived: 'bg-slate-100 text-[#667085] ring-slate-300',
  open: 'bg-[#EBF4FB] text-[#1769AA] ring-[#1769AA]/25',
  suspended: 'bg-[#FEF2F2] text-[#C62828] ring-red-600/25',
  revoked: 'bg-[#FEF2F2] text-[#C62828] ring-red-600/25',
  rejected: 'bg-[#FEF2F2] text-[#C62828] ring-red-600/25',
  expired: 'bg-[#FEF2F2] text-[#C62828] ring-red-600/25',
};

const LABELS: Record<string, string> = {
  needs_correction: 'Needs Correction',
  returned_for_correction: 'Needs Correction',
  withdrawn_archived: 'Archived',
  pending_review: 'Awaiting Approval',
  unverified_placeholder: 'Pending Verification',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const key = status.toLowerCase();
  const cls = STYLES[key] ?? 'bg-slate-100 text-[#172B3A] ring-slate-300';
  const label =
    LABELS[key] ?? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      {label}
    </span>
  );
};
