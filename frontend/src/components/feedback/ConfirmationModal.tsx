import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { FormError } from './FormError';

interface ConfirmationModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  requireReason = false,
  reasonLabel = 'Reason',
  reasonPlaceholder = 'Please enter a brief reason...',
  loading = false,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setReason('');
      setReasonError(null);
      window.setTimeout(() => cancelBtnRef.current?.focus(), 20);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 4) {
      setReasonError('Please enter a clear reason (at least 4 characters).');
      return;
    }
    setReasonError(null);
    await onConfirm(reason.trim());
  };

  const isDanger = variant === 'danger';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#172B3A]/50 sm:p-4"
    >
      <form
        onSubmit={handleConfirm}
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              isDanger ? 'bg-[#FEF2F2] text-[#C62828]' : 'bg-[#FFF4E8] text-[#D97719]'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="confirm-modal-title" className="text-base font-semibold text-[#172B3A]">
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#667085] leading-snug">{description}</p>
          </div>
        </div>

        {requireReason && (
          <div>
            <label
              htmlFor="confirm-reason-input"
              className="block text-xs font-medium text-[#172B3A] mb-1"
            >
              {reasonLabel} <span className="text-[#C62828]">*</span>
            </label>
            <textarea
              id="confirm-reason-input"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
              placeholder={reasonPlaceholder}
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#172B3A] disabled:bg-slate-50"
            />
            <FormError message={reasonError} />
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-slate-50 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
              isDanger
                ? 'bg-[#C62828] hover:bg-red-800'
                : 'bg-[#D97719] hover:bg-[#B45309]'
            }`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
