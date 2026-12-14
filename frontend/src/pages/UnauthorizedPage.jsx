import React from 'react';
import { ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function UnauthorizedPage() {
  const { logout } = useAuth();
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg-soft, #FBFAFD)' }}
    >
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-[18px] border border-[var(--border)] dark:border-slate-800 p-8 text-center shadow-elevated">
        <div className="h-14 w-14 rounded-full bg-[var(--red-bg)] text-[var(--red)] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
          Access Restricted
        </h1>
        <p className="text-sm text-[var(--gray-500)] dark:text-slate-400 mt-2">
          Your account does not currently have permission to view this page. Contact your
          Super Admin to assign access.
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-[8px] text-sm font-bold text-white bg-[var(--purple-600)] hover:bg-[var(--purple-700)] transition"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
