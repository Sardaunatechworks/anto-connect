import React from 'react';

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-14 w-full rounded-xl bg-white border border-slate-200/80 p-4 flex items-center justify-between"
        >
          <div className="h-3.5 w-1/3 rounded bg-slate-200" />
          <div className="h-3.5 w-1/5 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
};
