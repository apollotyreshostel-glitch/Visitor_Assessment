import React, { useState, useRef, useEffect } from 'react';
import { Menu, UserCircle2, KeyRound, LogOut, ChevronDown, Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { Modal } from '../common/Modal';
import { ModernLoader } from '../common/ModernLoader';
import { apiClient, getApiErrorMessage } from '../../api/client';

export function Header({ onOpenMobile }) {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');
    if (pwdForm.newPassword !== pwdForm.confirm) {
      setPwdError('New passwords do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await apiClient.post('/auth/change-password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword
      });
      setPwdSuccess('Password updated successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPwdError(getApiErrorMessage(err));
    } finally {
      setPwdSaving(false);
    }
  };

  const announcement = settings?.content?.announcementBanner?.trim();

  return (
    <>
      {announcement && (
        <div
          className="px-4 py-2 text-xs font-semibold text-white flex items-center justify-center gap-2 no-print"
          style={{ backgroundColor: 'var(--purple-700, #5B21B6)' }}
        >
          <Bell className="h-3.5 w-3.5 shrink-0" />
          <span>{announcement}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-[var(--border)] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-[var(--gray-500)] hover:bg-[var(--gray-100)] dark:hover:bg-slate-800 transition"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-[var(--gray-900)] dark:text-white truncate">
              {settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className="hidden md:inline-flex items-center px-3 py-1 rounded-full text-xs font-bold"
            style={{
              backgroundColor: 'var(--purple-100, #EDE9FE)',
              color: 'var(--purple-700, #5B21B6)'
            }}
          >
            {user?.role?.name ||
              (user?.roleType === 'super_admin' ? 'Super Admin' : 'Authorized User')}
          </span>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] dark:border-slate-700 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition"
            >
              <UserCircle2
                className="h-7 w-7"
                style={{ color: 'var(--color-primary, #7C3AED)' }}
              />
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-[var(--gray-900)] dark:text-white leading-tight">
                  {user?.name}
                </div>
                <div className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 leading-tight">
                  {user?.userId || user?.email}
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-[var(--gray-500)]" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-slate-900 border border-[var(--border)] dark:border-slate-800 shadow-elevated py-2 z-50">
                <div className="px-4 py-2 border-b border-[var(--border)] dark:border-slate-800">
                  <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                    {user?.name}
                  </p>
                  <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
                    {user?.userId || user?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPwdModalOpen(true);
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--gray-700)] dark:text-slate-200 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <KeyRound className="h-4 w-4 text-[var(--gray-500)]" />
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-[var(--red)] hover:bg-[var(--red-bg)] flex items-center gap-2.5"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title="Change Account Password"
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {pwdError && (
            <div className="p-3 rounded-lg bg-[var(--red-bg)] border border-[#EFC7CD] text-xs font-semibold text-[var(--red)]">
              {pwdError}
            </div>
          )}
          {pwdSuccess && (
            <div className="p-3 rounded-lg bg-[var(--green-bg)] border border-[#BBE7D4] text-xs font-semibold text-[var(--green)]">
              {pwdSuccess}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwdForm.currentPassword}
              onChange={(e) =>
                setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              className="w-full rounded-lg border border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[var(--purple-600)] focus:ring-2 focus:ring-[var(--purple-100)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.newPassword}
              onChange={(e) =>
                setPwdForm((p) => ({ ...p, newPassword: e.target.value }))
              }
              className="w-full rounded-lg border border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[var(--purple-600)] focus:ring-2 focus:ring-[var(--purple-100)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.confirm}
              onChange={(e) => setPwdForm((p) => ({ ...p, confirm: e.target.value }))}
              className="w-full rounded-lg border border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[var(--purple-600)] focus:ring-2 focus:ring-[var(--purple-100)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwdModalOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-semibold border border-[var(--gray-300)] dark:border-slate-700 text-[var(--purple-700)] hover:bg-[var(--purple-50)]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={pwdSaving}
              className="px-4 py-2 rounded-lg text-sm font-bold text-white"
              style={{
                backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)',
                color: 'var(--color-btn-primary-text, #FFFFFF)'
              }}
            >
              {pwdSaving ? <ModernLoader type="button" text="Updating…" /> : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
