import React from 'react';

interface SummaryCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'blue' | 'green' | 'orange' | 'neutral';
}

const ACCENT_MAP = {
  blue: 'bg-[#EBF4FB] text-[#1769AA]',
  green: 'bg-[#ECF8F1] text-[#23965B]',
  orange: 'bg-[#FFF4E8] text-[#D97719]',
  neutral: 'bg-slate-100 text-[#172B3A]',
};

export const SummaryCard: React.FC<SummaryCardProps> = ({
  label,
  value,
  helper,
  icon: Icon,
  accent = 'blue',
}) => {
  return (
    <div className="rounded-xl bg-white p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#667085] truncate">{label}</p>
        <p className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B3A] font-code">
          {value}
        </p>
        {helper && <p className="mt-1 text-xs text-[#667085] truncate">{helper}</p>}
      </div>
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ACCENT_MAP[accent]}`}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
};
