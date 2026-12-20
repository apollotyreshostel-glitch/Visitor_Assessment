import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  UserCircle2,
  KeyRound,
  LogOut,
  ChevronDown,
  Bell,
  Clock,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Info,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { Modal } from '../common/Modal';
import { ModernLoader } from '../common/ModernLoader';
import { apiClient, getApiErrorMessage } from '../../api/client';

function formatLiveIstClock(date = new Date()) {
  const datePart = date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const timePart = date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  return { datePart, timePart };
}

export function Header({ onOpenMobile }) {
  const { user, logout, hasPermission } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [clock, setClock] = useState(() => formatLiveIstClock());

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const menuRef = useRef(null);
  const notifRef = useRef(null);
  const canViewDashboard = hasPermission('view_dashboard');

  // Update live IST clock every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setClock(formatLiveIstClock());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadAlerts = useCallback(async () => {
    if (!canViewDashboard) {
      setAlerts([]);
      return;
    }
    setAlertsLoading(true);
    try {
      const res = await apiClient.get('/dashboard/summary');
      const payload = res.data?.data;
      setAlerts(Array.isArray(payload?.alerts) ? payload.alerts : []);
    } catch {
      // Fail quietly in header bell so navigation never breaks
    } finally {
      setAlertsLoading(false);
    }
  }, [canViewDashboard]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    const handleDashboardUpdate = (event) => {
      if (Array.isArray(event?.detail?.alerts)) {
        setAlerts(event.detail.alerts);
      }
    };
    window.addEventListener('apollo:dashboard-alerts', handleDashboardUpdate);
    return () => window.removeEventListener('apollo:dashboard-alerts', handleDashboardUpdate);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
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
  const urgentCount = alerts.filter((a) => a.severity === 'danger' || a.severity === 'warning').length;
  const totalNotifCount = alerts.length;

  const getSeverityBadge = (severity) => {
    if (severity === 'danger') {
      return {
        icon: ShieldAlert,
        bg: 'bg-[var(--red-bg)] text-[var(--red)] border-[#EFC7CD]'
      };
    }
    if (severity === 'warning') {
      return {
        icon: AlertTriangle,
        bg: 'bg-[var(--amber-bg)] text-[var(--amber)] border-[#F6DFB0]'
      };
    }
    if (severity === 'success') {
      return {
        icon: CheckCircle2,
        bg: 'bg-[var(--green-bg)] text-[var(--green)] border-[#BBE7D4]'
      };
    }
    return {
      icon: Info,
      bg: 'bg-[var(--purple-50)] text-[var(--purple-700)] border-[var(--purple-100)]'
    };
  };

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

      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-[var(--border)] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-[var(--gray-500)] hover:bg-[var(--gray-100)] dark:hover:bg-slate-800 transition"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-head text-base sm:text-lg font-extrabold text-[var(--gray-900)] dark:text-white truncate">
              {settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment'}
            </h1>
            <p className="hidden md:block text-[11px] font-medium text-[var(--gray-500)] dark:text-slate-400 truncate">
              Apollo Tyres Ltd. — Enterprise Visitor Safety &amp; Compliance Portal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Live Date & Time (IST) */}
          <div
            className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] dark:border-slate-700 bg-[var(--bg-soft)] dark:bg-slate-800/80 text-xs"
            title="Current Indian Standard Time (IST)"
          >
            <Clock className="h-3.5 w-3.5 text-[var(--purple-600)] shrink-0" />
            <span className="font-semibold text-[var(--gray-700)] dark:text-slate-200">
              {clock.datePart}
            </span>
            <span className="text-[var(--gray-300)] dark:text-slate-600">|</span>
            <span className="font-bold text-[var(--purple-700)] dark:text-purple-300">
              {clock.timePart} IST
            </span>
          </div>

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

          {/* Notification Panel Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Open notifications panel"
              title="Notifications & Smart Alerts"
              className="relative h-10 w-10 rounded-xl border border-[var(--border)] dark:border-slate-700 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 flex items-center justify-center transition"
            >
              <Bell className="h-[18px] w-[18px] text-[var(--gray-700)] dark:text-slate-200" />
              {totalNotifCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center shadow-sm ${
                    urgentCount > 0 ? 'bg-[var(--red)]' : 'bg-[var(--purple-600)]'
                  }`}
                >
                  {totalNotifCount > 9 ? '9+' : totalNotifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-[var(--border)] dark:border-slate-800 shadow-elevated z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] dark:border-slate-800 flex items-center justify-between bg-[var(--purple-50)]/70 dark:bg-slate-800/70">
                  <div>
                    <p className="font-head text-xs font-extrabold text-[var(--gray-900)] dark:text-white">
                      Smart Alerts &amp; Notifications
                    </p>
                    <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400">
                      {clock.datePart} • {clock.timePart} IST
                    </p>
                  </div>
                  {canViewDashboard && (
                    <button
                      type="button"
                      onClick={loadAlerts}
                      disabled={alertsLoading}
                      className="p-1.5 rounded-lg text-[var(--purple-700)] hover:bg-[var(--purple-100)] dark:hover:bg-slate-700 transition"
                      title="Refresh alerts"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${alertsLoading ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)] dark:divide-slate-800">
                  {announcement && (
                    <div className="p-3.5 bg-[var(--purple-50)]/40 dark:bg-purple-950/20 flex items-start gap-2.5">
                      <Bell className="h-4 w-4 text-[var(--purple-600)] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-[var(--purple-900)] dark:text-purple-200">
                          System Announcement
                        </p>
                        <p className="text-[11px] text-[var(--gray-700)] dark:text-slate-300 mt-0.5">
                          {announcement}
                        </p>
                      </div>
                    </div>
                  )}

                  {!canViewDashboard ? (
                    <div className="p-5 text-center text-xs text-[var(--gray-500)] dark:text-slate-400">
                      Live operational alert metrics are visible to roles with Dashboard access.
                    </div>
                  ) : alerts.length === 0 ? (
                    <div className="p-5 text-center space-y-1">
                      <CheckCircle2 className="h-7 w-7 text-[var(--green)] mx-auto" />
                      <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white">
                        All Clear
                      </p>
                      <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400">
                        No pending alerts or incomplete visitor workflows right now.
                      </p>
                    </div>
                  ) : (
                    alerts.map((alert) => {
                      const badge = getSeverityBadge(alert.severity);
                      const SevIcon = badge.icon;
                      const canNavigate = !alert.permission || hasPermission(alert.permission);
                      return (
                        <div
                          key={alert.id}
                          className="p-3.5 hover:bg-[var(--purple-50)]/40 dark:hover:bg-slate-800/50 transition flex items-start gap-3"
                        >
                          <div className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${badge.bg}`}>
                            <SevIcon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white">
                              {alert.title}
                            </p>
                            <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 mt-0.5 leading-relaxed">
                              {alert.description}
                            </p>
                            {canNavigate && alert.route && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  navigate(alert.route);
                                }}
                                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--purple-700)] dark:text-purple-300 hover:underline"
                              >
                                Inspect Module
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--border)] dark:border-slate-700 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition"
            >
              <UserCircle2
                className="h-7 w-7 shrink-0"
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
              <ChevronDown className="h-4 w-4 text-[var(--gray-500)] shrink-0" />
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
