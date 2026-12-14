import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { ModernLoader } from './ModernLoader';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  destructive = true,
  loading = false
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
            destructive
              ? 'bg-[var(--red-bg)] text-[var(--red)]'
              : 'bg-[var(--purple-100)] text-[var(--purple-700)]'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm text-[var(--gray-700)] dark:text-slate-300 leading-relaxed">
          {message}
        </p>
      </div>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 rounded-lg text-sm font-semibold border border-[var(--gray-300)] dark:border-slate-700 text-[var(--purple-700)] dark:text-slate-300 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 rounded-lg text-sm font-bold text-white transition disabled:opacity-60 ${
            destructive
              ? 'bg-[var(--red)] hover:opacity-90'
              : 'bg-[var(--purple-600)] hover:bg-[var(--purple-700)]'
          }`}
        >
          {loading ? <ModernLoader type="button" text="Processing…" /> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
