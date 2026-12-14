import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-[var(--border)] dark:border-slate-700 bg-[var(--purple-50)]/40 dark:bg-slate-900/30">
      <div className="h-12 w-12 rounded-full bg-[var(--purple-100)] dark:bg-purple-900/40 flex items-center justify-center mb-3">
        <Icon className="h-6 w-6 text-[var(--purple-700)] dark:text-purple-300" />
      </div>
      <h3 className="text-sm font-bold text-[var(--gray-900)] dark:text-slate-100">{title}</h3>
      {description && (
        <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-1 max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
