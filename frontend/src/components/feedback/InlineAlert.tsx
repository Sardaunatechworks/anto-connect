import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastVariant } from '../../lib/notify';

const STYLES: Record<
  ToastVariant,
  { box: string; icon: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    box: 'bg-[#ECF8F1] border-[#23965B]/35 text-[#14532D]',
    icon: 'text-[#23965B]',
    Icon: CheckCircle2,
  },
  error: {
    box: 'bg-[#FEF2F2] border-[#C62828]/35 text-[#991B1B]',
    icon: 'text-[#C62828]',
    Icon: AlertCircle,
  },
  warning: {
    box: 'bg-[#FFF4E8] border-[#F28C28]/50 text-[#9A3412]',
    icon: 'text-[#D97719]',
    Icon: AlertTriangle,
  },
  info: {
    box: 'bg-[#EBF4FB] border-[#1769AA]/35 text-[#0F4C81]',
    icon: 'text-[#1769AA]',
    Icon: Info,
  },
};

export const InlineAlert: React.FC<{
  variant: ToastVariant;
  message: string;
  onDismiss?: () => void;
}> = ({ variant, message, onDismiss }) => {
  const { box, icon, Icon } = STYLES[variant];
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl px-4 py-3 text-sm border flex items-start justify-between gap-3 ${box}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${icon}`} />
        <span className="break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="shrink-0 rounded p-1 hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
