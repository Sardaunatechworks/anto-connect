import React from 'react';
import { AlertCircle } from 'lucide-react';

export const FormError: React.FC<{ message?: string | null }> = ({ message }) => {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#C62828]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
};
