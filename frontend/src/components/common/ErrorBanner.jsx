import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-[#EFC7CD] bg-[var(--red-bg)] dark:bg-red-950/30 dark:border-red-900 p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 text-[var(--red)] dark:text-red-300">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p className="text-sm font-semibold">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-[var(--red)] dark:text-red-300 border border-[#EFC7CD] dark:border-red-800 hover:bg-white/80 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
