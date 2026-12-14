import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-slate-900 rounded-[14px] shadow-elevated border border-[var(--border)] dark:border-slate-800 max-h-[90vh] flex flex-col overflow-hidden fade-in-view`}
      >
        <div className="px-6 py-4 border-b border-[var(--border)] dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--gray-500)] hover:text-[var(--gray-900)] dark:hover:text-slate-200 hover:bg-[var(--gray-100)] dark:hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
