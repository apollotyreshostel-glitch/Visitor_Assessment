import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CalendarCheck2,
  ShieldCheck,
  ShieldOff,
  ClipboardCheck,
  Award,
  RefreshCw,
  Building2,
  MapPin,
  TrendingUp,
  AlertTriangle,
  Download
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTimeIST } from '../../utils/formatters';
import { exportDashboardPptx } from '../../utils/pptxExport';

export function DashboardPage() {
  const { settings } = useSettings();
  const { user } = useAuth();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingPpt, setDownloadingPpt] = useState(false);
  const [pptSuccess, setPptSuccess] = useState('');
  const [pptError, setPptError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await apiClient.get('/dashboard/summary', { params });
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleDownloadPpt = async () => {
    if (!data) return;
    setDownloadingPpt(true);
    setPptSuccess('');
    setPptError('');
    try {
      const res = await exportDashboardPptx({
        data,
        settings,
        user,
        startDate,
        endDate
      });
      setPptSuccess(
        `PowerPoint presentation (${res.slideCount} slides) downloaded: ${res.fileName}`
      );
    } catch (err) {
      setPptError(getApiErrorMessage(err, 'Failed to generate Dashboard PowerPoint (.pptx).'));
    } finally {
      setDownloadingPpt(false);
    }
  };

  const cards = data?.summaryCards;
  const charts = data?.charts;
  const sections = data?.sections;
  const readiness = data?.systemReadiness;

  const summaryItems = cards
    ? [
        {
          label: 'Total Visitors',
          value: cards.totalVisitors,
          icon: Users,
          accent: '#7C3AED',
          bg: 'var(--purple-100)'
        },
        {
          label: "Today's Visitors",
          value: cards.todaysVisitors,
          icon: CalendarCheck2,
          accent: '#5B21B6',
          bg: 'var(--purple-100)'
        },
        {
          label: 'Active Visitors',
          value: cards.activeVisitors,
          icon: ShieldCheck,
          accent: '#1D8A5E',
          bg: 'var(--green-bg)'
        },
        {
          label: 'Expired Visitors',
          value: cards.expiredVisitors,
          icon: ShieldOff,
          accent: '#C22B3D',
          bg: 'var(--red-bg)'
        },
        {
          label: 'Assessment Completed',
          value: cards.assessmentsCompleted,
          icon: ClipboardCheck,
          accent: '#7C3AED',
          bg: 'var(--purple-100)'
        },
        {
          label: 'Average Assessment Score',
          value: `${cards.averageAssessmentScore}%`,
          icon: Award,
          accent: '#B4790C',
          bg: 'var(--amber-bg)'
        }
      ]
    : [];

  const pieColors = ['#1D8A5E', '#C22B3D'];

  return (
    <div className="space-y-6">
      {/* Header & Date Filters */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {settings?.content?.dashboardHeading || 'Visitor Safety & Assessment Overview'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live visitor registrations, validity metrics, and safety assessment performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-card">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500 pl-1">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition hover:opacity-95"
            style={{
              backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)',
              color: 'var(--color-btn-primary-text, #FFFFFF)'
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            disabled={loading || !data || downloadingPpt}
            onClick={handleDownloadPpt}
            title="Download Dashboard analytics as a PowerPoint presentation (.pptx)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-secondary, #5B21B6)',
              color: '#FFFFFF'
            }}
          >
            <Download className="h-3.5 w-3.5" />
            {downloadingPpt ? 'Generating PPT…' : 'Download PPT'}
          </button>
        </div>
      </div>

      {/* Super Admin Setup Readiness Banner */}
      {user?.roleType === 'super_admin' &&
        readiness &&
        (!readiness.validityConfigured ||
          !readiness.questionnairePublished ||
          !readiness.declarationsConfigured) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-bold">Initial Configuration Required Before Visitor Check-In:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {!readiness.validityConfigured && (
                    <li>
                      Configure <strong>Visitor Validity Duration</strong> in{' '}
                      <Link to="/admin-panel" className="underline font-semibold">
                        Admin Panel
                      </Link>
                      .
                    </li>
                  )}
                  {!readiness.questionnairePublished && (
                    <li>
                      Add official questions and publish the questionnaire in{' '}
                      <Link to="/qr-questions" className="underline font-semibold">
                        Assessment QR &amp; Questions
                      </Link>
                      .
                    </li>
                  )}
                  {!readiness.declarationsConfigured && (
                    <li>
                      Add official <strong>Health &amp; Safety Declarations</strong> in{' '}
                      <Link to="/admin-panel" className="underline font-semibold">
                        Admin Panel
                      </Link>
                      .
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

      <ErrorBanner message={error} onRetry={fetchDashboard} />
      {pptError && <ErrorBanner message={pptError} />}
      {pptSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-3">
          <span>{pptSuccess}</span>
          <button
            type="button"
            onClick={() => setPptSuccess('')}
            className="text-emerald-700 dark:text-emerald-300 hover:underline font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading Apollo Tyres dashboard analytics..." />
      ) : data ? (
        <>
          {/* 6 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {summaryItems.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-card flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {card.label}
                    </span>
                    <div
                      className="h-9 w-9 rounded-[9px] flex items-center justify-center"
                      style={{ backgroundColor: card.bg, color: card.accent }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {card.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Monthly Visitor Registration */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Monthly Visitor Registration
              </h3>
              {charts.monthlyRegistration.length === 0 ? (
                <EmptyState
                  title="No registration trend data"
                  description="Monthly trends will appear automatically as visitors register."
                />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.monthlyRegistration}>
                      <defs>
                        <linearGradient id="apolloPurpleGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="visitors"
                        stroke="#7C3AED"
                        strokeWidth={2.5}
                        fill="url(#apolloPurpleGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 2. Active vs Expired Visitors */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Active vs Expired Visitors
              </h3>
              {cards.totalVisitors === 0 ? (
                <EmptyState
                  title="No visitor validity records"
                  description="Active and expired ratios will display once visitors are registered."
                />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.activeVsExpired}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={90}
                        paddingAngle={4}
                        label
                      >
                        {charts.activeVsExpired.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={pieColors[idx % pieColors.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 3. Assessment Performance */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Assessment Performance Distribution
              </h3>
              {cards.assessmentsCompleted === 0 ? (
                <EmptyState
                  title="No assessment submissions yet"
                  description="Score distribution across percentage brackets will render after assessments."
                />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.assessmentPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Assessments" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 4. Company-wise Visitor Statistics */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Company-wise Visitor Statistics
              </h3>
              {charts.companyWiseStats.length === 0 ? (
                <EmptyState
                  title="No company data available"
                  description="Top visiting organizations will appear here."
                />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.companyWiseStats} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="company"
                        width={120}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="visitors" name="Visitors" fill="#5B21B6" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Quick Statistics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3">
              <div className="h-10 w-10 rounded-[9px] bg-[var(--purple-100)] text-[var(--purple-700)] flex items-center justify-center">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Unique Companies</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections.quickStats.uniqueCompanies}
                </p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3">
              <div className="h-10 w-10 rounded-[9px] bg-[var(--purple-100)] text-[var(--purple-700)] flex items-center justify-center">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--gray-500)]">Top BU / Area</p>
                <p className="font-head text-sm font-extrabold text-[var(--gray-900)] dark:text-white truncate">
                  {sections.quickStats.topBuArea} ({sections.quickStats.topBuCount})
                </p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3">
              <div className="h-10 w-10 rounded-[9px] bg-[var(--green-bg)] text-[var(--green)] flex items-center justify-center">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Active Visitor Rate</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections.quickStats.activeRatePercent}%
                </p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3">
              <div className="h-10 w-10 rounded-[9px] bg-[var(--amber-bg)] text-[var(--amber)] flex items-center justify-center">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Today&apos;s Assessments</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections.quickStats.todaysAssessments}
                </p>
              </div>
            </div>
          </div>

          {/* 3 Activity Tables */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Recent Visitor Registrations */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Recent Visitor Registrations
              </h3>
              {sections.recentRegistrations.length === 0 ? (
                <EmptyState title="No recent registrations" />
              ) : (
                <div className="space-y-3">
                  {sections.recentRegistrations.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {v.visitorName}{' '}
                          <span className="font-normal text-slate-500">({v.visitorId})</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {v.companyName} • {v.buArea}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTimeIST(v.registrationTimestamp)}
                        </p>
                      </div>
                      <StatusBadge status={v.validityStatus} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Expired Visitors */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Recently Expired Visitors
              </h3>
              {sections.recentlyExpired.length === 0 ? (
                <EmptyState title="No expired visitors" />
              ) : (
                <div className="space-y-3">
                  {sections.recentlyExpired.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {v.visitorName}{' '}
                          <span className="font-normal text-slate-500">({v.visitorId})</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {v.companyName} • {v.buArea}
                        </p>
                        <p className="text-[11px] text-red-500">
                          Expired: {formatDateTimeIST(v.expiryDate)}
                        </p>
                      </div>
                      <StatusBadge status="Expired" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Latest Assessment Activities */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Latest Assessment Activities
              </h3>
              {sections.latestAssessmentActivities.length === 0 ? (
                <EmptyState title="No assessment activities" />
              ) : (
                <div className="space-y-3">
                  {sections.latestAssessmentActivities.map((a) => (
                    <div
                      key={a._id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {a.visitorName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {a.companyName} • v{a.versionNumber}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Score: {a.obtainedMarks}/{a.maximumMarks} ({a.percentage}%)
                        </p>
                      </div>
                      <StatusBadge status={a.assessmentStatus} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
