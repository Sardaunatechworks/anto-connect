import React from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export const ToastBanner: React.FC<{
  type: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
}> = ({ type, message, onDismiss }) => {
  const isError = type === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`rounded-xl px-4 py-3 text-sm border flex items-start justify-between gap-3 ${
        isError
          ? 'bg-[#FEF2F2] border-red-200 text-[#991B1B]'
          : 'bg-[#ECF8F1] border-emerald-200 text-[#14532D]'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#C62828]" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#23965B]" />
        )}
        <span className="break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded p-1 hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
