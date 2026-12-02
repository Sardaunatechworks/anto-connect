import React from 'react';
import { useToastStore } from '../../lib/notify';
import { Toast } from './Toast';

export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed z-[60] top-3 inset-x-3 sm:inset-x-auto sm:top-4 sm:right-4 sm:w-96 flex flex-col gap-2.5"
    >
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={dismiss} />
      ))}
    </div>
  );
};
