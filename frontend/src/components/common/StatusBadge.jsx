import React from 'react';

export function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();

  let classes =
    'bg-[var(--gray-badge-bg)] text-[var(--gray-badge)] border-[#DCDAE6] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  if (
    normalized === 'active' ||
    normalized === 'passed' ||
    normalized === 'completed' ||
    normalized === 'valid' ||
    normalized === 'imported'
  ) {
    classes =
      'bg-[var(--green-bg)] text-[var(--green)] border-[#BBE7D4] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
  } else if (
    normalized === 'expired' ||
    normalized === 'failed' ||
    normalized === 'inactive' ||
    normalized === 'invalid'
  ) {
    classes =
      'bg-[var(--red-bg)] text-[var(--red)] border-[#EFC7CD] dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
  } else if (
    normalized.includes('pending') ||
    normalized === 'draft' ||
    normalized === 'duplicate' ||
    normalized === 'partial'
  ) {
    classes =
      'bg-[var(--amber-bg)] text-[var(--amber)] border-[#F6DFB0] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
  } else if (normalized === 'published') {
    classes =
      'bg-[var(--purple-100)] text-[var(--purple-700)] border-[#DDD6FE] dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${classes}`}
    >
      {status}
    </span>
  );
}
