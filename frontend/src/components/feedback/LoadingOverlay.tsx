import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingOverlay: React.FC<{ show: boolean; label?: string }> = ({
  show,
  label = 'Processing...',
}) => {
  if (!show) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/25 backdrop-blur-[1px]"
    >
      <div className="rounded-xl bg-white px-5 py-4 shadow-lg border border-slate-200 flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-[#1769AA]" />
        <span className="text-sm font-medium text-[#172B3A]">{label}</span>
      </div>
    </div>
  );
};
