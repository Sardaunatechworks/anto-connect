import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem, ToastVariant } from '../../lib/notify';

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    container: 'bg-[#ECF8F1] border-[#23965B]/40 text-[#14532D]',
    iconColor: 'text-[#23965B]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-[#FEF2F2] border-[#C62828]/40 text-[#991B1B]',
    iconColor: 'text-[#C62828]',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-[#FFF4E8] border-[#F28C28]/60 text-[#9A3412]',
    iconColor: 'text-[#D97719]',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-[#EBF4FB] border-[#1769AA]/40 text-[#0F4C81]',
    iconColor: 'text-[#1769AA]',
    Icon: Info,
  },
};

export const Toast: React.FC<{ toast: ToastItem; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  const { container, iconColor, Icon } = VARIANT_STYLES[toast.variant];

  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto w-full rounded-xl border px-4 py-3 shadow-md transition-all duration-200 flex items-start justify-between gap-3 ${container}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} />
        <p className="text-sm font-medium leading-snug break-words">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-md p-1 hover:bg-black/5 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
