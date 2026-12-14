import React, { useState } from 'react';
import {
  Search,
  ShieldCheck,
  ShieldX,
  UserCheck,
  Building2,
  Phone,
  Calendar,
  MapPin,
  User
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ModernLoader } from '../../components/common/ModernLoader';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { formatDateTimeIST } from '../../utils/formatters';

export function CheckingPage() {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setSearched(true);
    setSelected(null);
    try {
      const res = await apiClient.get('/checking/search', {
        params: { q: query.trim() }
      });
      const results = res.data.data.matches || [];
      setMatches(results);
      if (results.length === 1) {
        setSelected(results[0]);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to verify visitor validity.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Visitor Validity Checking
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Verify live gate-entry validity using Mobile Number, Visitor Name, or Company Name.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-card flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            required
            placeholder="Enter Visitor Mobile Number, Visitor Name, or Company Name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-[8px] border-[1.5px] border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:border-[var(--purple-600)] focus:ring-[3px] focus:ring-[var(--purple-100)] transition"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-[8px] text-sm font-bold text-white shrink-0 transition hover:brightness-95"
          style={{
            backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)',
            color: 'var(--color-btn-primary-text, #FFFFFF)'
          }}
        >
          {loading ? <ModernLoader type="button" text="Checking…" /> : 'Check Validity'}
        </button>
      </form>

      <ErrorBanner message={error} />

      {loading && <LoadingSpinner label="Checking backend validity rules..." />}

      {!loading && searched && matches.length === 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-10 border border-slate-200/80 dark:border-slate-800 shadow-card text-center">
          <ShieldX className="h-12 w-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            No Visitor Record Found.
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Verify the mobile number, visitor name, or company name and try again.
          </p>
        </div>
      )}

      {/* Multiple matches selector */}
      {!loading && matches.length > 1 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Multiple Matching Visitors ({matches.length}) — Select Record:
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelected(m)}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition ${
                  selected?.id === m.id
                    ? 'bg-[var(--purple-50)] dark:bg-purple-950/30 ring-1 ring-[var(--purple-600)]'
                    : 'hover:bg-[var(--purple-50)]/60 dark:hover:bg-slate-800'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {m.visitorName} ({m.visitorId})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {m.companyName} • {m.mobileNumber} • Visit: {m.visitDateString}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    m.validityStatus === 'Active'
                      ? 'bg-[var(--green-bg)] text-[var(--green)]'
                      : 'bg-[var(--red-bg)] text-[var(--red)]'
                  }`}
                >
                  {m.validityStatus.toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Visitor Validity Card */}
      {!loading && selected && (
        <div className="bg-white dark:bg-slate-900 rounded-[12px] border border-[var(--border)] dark:border-slate-800 shadow-elevated overflow-hidden fade-in-view">
          <div
            className={`p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white ${
              selected.validityStatus === 'Active' ? 'bg-[var(--green)]' : 'bg-[var(--red)]'
            }`}
          >
            <div className="flex items-center gap-3">
              {selected.validityStatus === 'Active' ? (
                <ShieldCheck className="h-10 w-10 shrink-0" />
              ) : (
                <ShieldX className="h-10 w-10 shrink-0" />
              )}
              <div>
                <div className="text-xl font-extrabold tracking-wide">
                  {selected.validityStatus === 'Active'
                    ? 'ACTIVE – Visitor validity is currently active.'
                    : 'EXPIRED – Visitor validity has ended.'}
                </div>
                <p className="text-xs text-white/85 mt-0.5">
                  Verified live against server validity configuration
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-[11px] uppercase tracking-wider text-white/75 block">
                Visitor ID
              </span>
              <span className="text-lg font-extrabold">{selected.visitorId}</span>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <User className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">Visitor Name</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.visitorName}
                </strong>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <Building2 className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">Company Name</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.companyName}
                </strong>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <Phone className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">Mobile Number</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.mobileNumber}
                </strong>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <UserCheck className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">Whom to Meet</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.whomToMeet}
                </strong>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <MapPin className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">BU / Area of Visit</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.buArea}
                </strong>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-start gap-3">
              <Calendar className="h-4 w-4 text-[var(--purple-700)] mt-0.5" />
              <div>
                <span className="text-slate-400 block">Visit Date &amp; Time (IST)</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {selected.visitDateString} {selected.visitTimeString}
                </strong>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span>
              <strong>Expiry Date &amp; Time:</strong>{' '}
              {formatDateTimeIST(selected.expiryDate)}
            </span>
            <span className="text-slate-400">
              Validity status is enforced by the backend and cannot be manually altered.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
