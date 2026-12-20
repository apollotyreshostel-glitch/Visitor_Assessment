import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading dashboard analytics">
      {/* Header & Filter Bar Skeleton */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-64 rounded-lg bg-[var(--purple-100)] dark:bg-slate-800" />
          <div className="h-4 w-96 max-w-full rounded-md bg-slate-100 dark:bg-slate-800/70" />
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 w-28 rounded-xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      </div>

      {/* 8 KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 w-9 rounded-xl bg-[var(--purple-50)] dark:bg-slate-800" />
            </div>
            <div className="h-7 w-16 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-3 w-36 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ))}
      </div>

      {/* Charts Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card space-y-4"
          >
            <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-60 rounded-xl bg-[var(--bg-soft)] dark:bg-slate-800/50" />
          </div>
        ))}
      </div>
    </div>
  );
}
