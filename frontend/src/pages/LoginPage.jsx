import React, { useState } from 'react';
import { Navigate, useNavigate, useLocation, Link } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, ArrowRight, QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { getApiErrorMessage } from '../api/client';
import { BrandLogo } from '../components/common/BrandLogo';
import { ModernLoader } from '../components/common/ModernLoader';
import { SIDEBAR_ITEMS } from '../components/layout/Sidebar';

export function LoginPage() {
  const { user, login } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    const firstAllowed =
      SIDEBAR_ITEMS.find(
        (item) =>
          user.roleType === 'super_admin' ||
          item.permissions.some((p) => user.permissions?.includes(p))
      )?.to || '/unauthorized';
    return <Navigate to={firstAllowed} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      const fromPath = location.state?.from?.pathname;
      if (fromPath && fromPath !== '/login') {
        navigate(fromPath, { replace: true });
        return;
      }
      const firstAllowed =
        SIDEBAR_ITEMS.find(
          (item) =>
            loggedUser.roleType === 'super_admin' ||
            item.permissions.some((p) => loggedUser.permissions?.includes(p))
        )?.to || '/unauthorized';
      navigate(firstAllowed, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center p-6"
      style={{
        background:
          'radial-gradient(circle at 12% 15%, var(--purple-100, #EDE9FE) 0%, transparent 42%), radial-gradient(circle at 88% 85%, var(--purple-50, #F6F4FE) 0%, transparent 45%), var(--bg, #FFFFFF)'
      }}
    >
      <div className="w-full max-w-[420px] bg-white dark:bg-slate-900 rounded-[18px] shadow-elevated border border-[var(--border)] dark:border-slate-800 overflow-hidden fade-in-view">
        <div className="p-8 pb-7">
          <div className="mb-5">
            <BrandLogo />
          </div>
          <h2 className="font-head text-lg font-extrabold text-[var(--purple-900)] dark:text-white">
            {settings?.content?.loginTitle || 'Apollo Tyres Corporate Portal'}
          </h2>
          <p className="text-[13.5px] text-[var(--gray-700)] dark:text-slate-400 mt-1.5 leading-relaxed">
            {settings?.content?.loginSubtitle ||
              'Sign in with your authorized corporate account'}
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-[8px] bg-[var(--amber-bg)] dark:bg-red-950/40 border border-[#F6DFB0] dark:border-red-900 text-xs font-semibold text-[var(--red)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                User ID or Corporate Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[var(--gray-500)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter User ID or superadmin@apollotyres.local"
                  className="w-full pl-10 pr-4 py-2.5 rounded-[8px] border-[1.5px] border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[var(--gray-900)] dark:text-white focus:outline-none focus:border-[var(--purple-600)] focus:ring-[3px] focus:ring-[var(--purple-100)] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[var(--gray-500)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[8px] border-[1.5px] border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[var(--gray-900)] dark:text-white focus:outline-none focus:border-[var(--purple-600)] focus:ring-[3px] focus:ring-[var(--purple-100)] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gray-500)] hover:text-[var(--gray-900)]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-[8px] text-[13.5px] font-bold flex items-center justify-center gap-2 transition hover:brightness-95 disabled:opacity-70"
              style={{
                backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)',
                color: 'var(--color-btn-primary-text, #FFFFFF)'
              }}
            >
              {submitting ? (
                <ModernLoader type="button" text="Signing in…" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[var(--border)] dark:border-slate-800 flex items-center justify-between text-xs text-[var(--gray-500)]">
            <span>Public Visitor?</span>
            <Link
              to="/visitor/register"
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--purple-700)] hover:underline"
            >
              <QrCode className="h-3.5 w-3.5" />
              Open Visitor Registration
            </Link>
          </div>

          {import.meta.env.DEV && (
            <div className="mt-4 p-3 rounded-[10px] bg-[var(--purple-50)] dark:bg-purple-950/30 border border-[var(--border)] dark:border-purple-900 text-[11px] text-[var(--gray-700)] dark:text-slate-300 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[var(--purple-700)] dark:text-purple-300">
                  Local Dev Super Admin
                </p>
                <p className="font-mono">superadmin@apollotyres.local / ChangeMe@123</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail('superadmin@apollotyres.local');
                  setPassword('ChangeMe@123');
                }}
                className="px-2.5 py-1 rounded-[6px] bg-[var(--purple-600)] hover:bg-[var(--purple-700)] text-white font-bold shrink-0 transition"
              >
                Use
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-5 text-xs text-[var(--gray-500)] text-center">
        {settings?.content?.footerText}
      </p>
    </div>
  );
}
