import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ClipboardCheck,
  Clock3,
  CheckCircle2,
  XCircle,
  LogIn,
  LogOut,
  ShieldOff,
  RefreshCw,
  Building2,
  MapPin,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  Download,
  FileText,
  FileSpreadsheet,
  Printer,
  CalendarRange,
  ShieldAlert,
  Info,
  ArrowRight
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { DashboardSkeleton } from '../../components/dashboard/DashboardSkeleton';
import { DashboardChartsGrid } from '../../components/dashboard/DashboardChartsGrid';
import { DashboardActivityGrid } from '../../components/dashboard/DashboardActivityGrid';
import { exportDashboardPptx } from '../../utils/pptxExport';
import { exportDashboardPdf, exportDashboardExcel } from '../../utils/dashboardExports';
import { formatDateTimeIST } from '../../utils/formatters';

function getTodayIstString() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function getPresetDates(preset) {
  const todayIso = getTodayIstString();
  const [y, m, d] = todayIso.split('-').map(Number);

  if (preset === 'today') {
    return { startDate: todayIso, endDate: todayIso };
  }
  if (preset === 'week') {
    const utc = new Date(Date.UTC(y, m - 1, d));
    const offset = (utc.getUTCDay() + 6) % 7; // Monday = 0
    utc.setUTCDate(utc.getUTCDate() - offset);
    return { startDate: utc.toISOString().slice(0, 10), endDate: todayIso };
  }
  if (preset === 'month') {
    return {
      startDate: `${String(y)}-${String(m).padStart(2, '0')}-01`,
      endDate: todayIso
    };
  }
  if (preset === 'year') {
    return { startDate: `${String(y)}-01-01`, endDate: todayIso };
  }
  return { startDate: '', endDate: '' };
}

const DATE_PRESETS = [
  { key: 'all', label: 'All Time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
  { key: 'custom', label: 'Custom Range' }
];

export function DashboardPage() {
  const { settings } = useSettings();
  const { user, hasPermission } = useAuth();

  const [preset, setPreset] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportingType, setExportingType] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');
  const [exportError, setExportError] = useState('');

  const activePresetLabel =
    DATE_PRESETS.find((p) => p.key === preset)?.label || 'All Time';

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await apiClient.get('/dashboard/summary', { params });
      const payload = res.data.data;
      setData(payload);
      window.dispatchEvent(
        new CustomEvent('apollo:dashboard-alerts', {
          detail: { alerts: payload?.alerts || [] }
        })
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSelectPreset = (key) => {
    setPreset(key);
    if (key === 'custom') return;
    const range = getPresetDates(key);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const handleCustomDateChange = (field, value) => {
    setPreset('custom');
    if (field === 'start') setStartDate(value);
    else setEndDate(value);
  };

  const handleExport = async (type) => {
    if (!data) return;
    setExportingType(type);
    setExportSuccess('');
    setExportError('');
    try {
      if (type === 'pdf') {
        const res = await exportDashboardPdf({
          data,
          settings,
          user,
          startDate,
          endDate,
          presetLabel: activePresetLabel
        });
        setExportSuccess(`Dashboard PDF (${res.pageCount} pages) downloaded: ${res.fileName}`);
      } else if (type === 'excel') {
        const res = exportDashboardExcel({
          data,
          settings,
          startDate,
          endDate,
          presetLabel: activePresetLabel
        });
        setExportSuccess(`Dashboard Excel workbook downloaded: ${res.fileName}`);
      } else if (type === 'pptx') {
        const res = await exportDashboardPptx({
          data,
          settings,
          user,
          startDate,
          endDate
        });
        setExportSuccess(
          `PowerPoint presentation (${res.slideCount} slides) downloaded: ${res.fileName}`
        );
      } else if (type === 'print') {
        window.print();
      }
    } catch (err) {
      setExportError(getApiErrorMessage(err, `Failed to export dashboard (${type.toUpperCase()}).`));
    } finally {
      setExportingType('');
    }
  };

  const cards = data?.summaryCards;
  const charts = data?.charts;
  const sections = data?.sections;
  const alerts = data?.alerts || [];
  const readiness = data?.systemReadiness;

  const kpiCards = cards
    ? [
        {
          label: 'Total Registered Visitors',
          value: cards.totalVisitors,
          sub: `${cards.todaysVisitors} registered today`,
          icon: Users,
          accent: '#3B0F63',
          iconBg: 'bg-[var(--purple-50)] text-[var(--purple-900)]'
        },
        {
          label: 'Assessment Completed',
          value: cards.assessmentsCompleted,
          sub: `${sections?.quickStats?.todaysAssessments ?? 0} completed today`,
          icon: ClipboardCheck,
          accent: '#7C3AED',
          iconBg: 'bg-[var(--purple-100)] text-[var(--purple-700)]'
        },
        {
          label: 'Assessment Pending',
          value: cards.assessmentsPending,
          sub:
            cards.incompleteWorkflowsCount > 0 || cards.pendingAnswerKeyCount > 0
              ? `${cards.incompleteWorkflowsCount} incomplete • ${cards.pendingAnswerKeyCount} pending key`
              : 'No pending evaluations',
          icon: Clock3,
          accent: '#B4790C',
          iconBg: 'bg-[var(--amber-bg)] text-[var(--amber)]'
        },
        {
          label: 'Assessment Passed',
          value: cards.assessmentsPassed,
          sub: `Average score: ${cards.averageAssessmentScore}%`,
          icon: CheckCircle2,
          accent: '#1D8A5E',
          iconBg: 'bg-[var(--green-bg)] text-[var(--green)]'
        },
        {
          label: 'Assessment Failed',
          value: cards.assessmentsFailed,
          sub: `${cards.assessmentsCompletedOnly ?? 0} ungraded completed`,
          icon: XCircle,
          accent: '#C22B3D',
          iconBg: 'bg-[var(--red-bg)] text-[var(--red)]'
        },
        {
          label: 'Currently Inside Premises',
          value: cards.currentlyInsidePremises ?? cards.activeVisitors,
          sub: `${sections?.quickStats?.activeRatePercent ?? 0}% active valid pass`,
          icon: LogIn,
          accent: '#2A63C7',
          iconBg: 'bg-[var(--blue-bg)] text-[var(--blue)]'
        },
        {
          label: 'Visitors Checked Out',
          value: cards.visitorsCheckedOut ?? cards.expiredVisitors,
          sub: 'Pass validity completed',
          icon: LogOut,
          accent: '#5B5F70',
          iconBg: 'bg-[var(--gray-badge-bg)] text-[var(--gray-badge)]'
        },
        {
          label: 'Expired Visitor Passes',
          value: cards.expiredVisitors,
          sub: 'Requires fresh registration',
          icon: ShieldOff,
          accent: '#C22B3D',
          iconBg: 'bg-[var(--red-bg)] text-[var(--red)]'
        }
      ]
    : [];

  const getAlertStyle = (severity) => {
    if (severity === 'danger') {
      return {
        wrapper: 'border-[#EFC7CD] bg-[var(--red-bg)]/70 dark:bg-red-950/30 dark:border-red-900',
        icon: ShieldAlert,
        iconColor: 'text-[var(--red)]'
      };
    }
    if (severity === 'warning') {
      return {
        wrapper: 'border-[#F6DFB0] bg-[var(--amber-bg)]/80 dark:bg-amber-950/30 dark:border-amber-900',
        icon: AlertTriangle,
        iconColor: 'text-[var(--amber)]'
      };
    }
    if (severity === 'success') {
      return {
        wrapper: 'border-[#BBE7D4] bg-[var(--green-bg)]/70 dark:bg-emerald-950/30 dark:border-emerald-900',
        icon: ShieldCheck,
        iconColor: 'text-[var(--green)]'
      };
    }
    return {
      wrapper: 'border-[var(--purple-100)] bg-[var(--purple-50)]/80 dark:bg-purple-950/30 dark:border-purple-900',
      icon: Info,
      iconColor: 'text-[var(--purple-700)]'
    };
  };

  return (
    <div className="space-y-6 max-w-full">
      {/* Enterprise Header + Presets + Date Range + Exports */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[var(--purple-50)] dark:bg-purple-950/40 border border-[var(--purple-100)] dark:border-purple-800 text-[10.5px] font-bold text-[var(--purple-700)] dark:text-purple-300 mb-1.5">
              <span>APOLLO TYRES ENTERPRISE ANALYTICS</span>
              {data?.meta?.generatedAt && (
                <span>• Synced {formatDateTimeIST(data.meta.generatedAt)}</span>
              )}
            </div>
            <h2 className="font-head text-2xl font-extrabold text-[var(--gray-900)] dark:text-white tracking-tight">
              {settings?.content?.dashboardHeading || 'Visitor Safety & Assessment Overview'}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
              Real-time MongoDB operational metrics across visitor passes, safety assessments, gate checks, and alerts.
            </p>
          </div>

          {/* Export & Print Toolbar */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              disabled={loading || !data || Boolean(exportingType)}
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-[var(--border)] dark:border-slate-700 bg-white dark:bg-slate-800 text-[var(--purple-900)] dark:text-purple-200 hover:bg-[var(--purple-50)] dark:hover:bg-slate-700 transition disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--red)]" />
              {exportingType === 'pdf' ? 'Building PDF…' : 'Download PDF'}
            </button>

            <button
              type="button"
              disabled={loading || !data || Boolean(exportingType)}
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-[var(--border)] dark:border-slate-700 bg-white dark:bg-slate-800 text-[var(--purple-900)] dark:text-purple-200 hover:bg-[var(--purple-50)] dark:hover:bg-slate-700 transition disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--green)]" />
              {exportingType === 'excel' ? 'Exporting…' : 'Download Excel'}
            </button>

            <button
              type="button"
              disabled={loading || !data || Boolean(exportingType)}
              onClick={() => handleExport('pptx')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--color-secondary, #5B21B6)'
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {exportingType === 'pptx' ? 'Generating PPT…' : 'Download PPT'}
            </button>

            <button
              type="button"
              disabled={loading || !data}
              onClick={() => handleExport('print')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-[var(--border)] dark:border-slate-700 bg-white dark:bg-slate-800 text-[var(--gray-700)] dark:text-slate-200 hover:bg-[var(--purple-50)] dark:hover:bg-slate-700 transition disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={fetchDashboard}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)',
                color: 'var(--color-btn-primary-text, #FFFFFF)'
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Preset & Custom Date Filter Strip */}
        <div className="pt-3 border-t border-[var(--border)] dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gray-500)] mr-1">
              <CalendarRange className="h-3.5 w-3.5 text-[var(--purple-600)]" />
              Period:
            </span>
            {DATE_PRESETS.map((item) => {
              const active = preset === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectPreset(item.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    active
                      ? 'bg-[var(--purple-600)] text-white shadow-sm'
                      : 'bg-[var(--bg-soft)] dark:bg-slate-800 text-[var(--gray-700)] dark:text-slate-300 border border-[var(--border)] dark:border-slate-700 hover:bg-[var(--purple-50)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--gray-500)]">From</span>
              <input
                type="date"
                aria-label="Dashboard From Date"
                value={startDate}
                onChange={(e) => handleCustomDateChange('start', e.target.value)}
                className="text-xs rounded-lg border border-[var(--gray-300)] dark:border-slate-700 bg-[var(--bg-soft)] dark:bg-slate-800 px-2.5 py-1.5 focus:outline-none focus:border-[var(--purple-600)]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--gray-500)]">To</span>
              <input
                type="date"
                aria-label="Dashboard To Date"
                value={endDate}
                onChange={(e) => handleCustomDateChange('end', e.target.value)}
                className="text-xs rounded-lg border border-[var(--gray-300)] dark:border-slate-700 bg-[var(--bg-soft)] dark:bg-slate-800 px-2.5 py-1.5 focus:outline-none focus:border-[var(--purple-600)]"
              />
            </div>
            {(startDate || endDate || preset !== 'all') && (
              <button
                type="button"
                onClick={() => handleSelectPreset('all')}
                className="text-xs font-bold px-2.5 py-1.5 rounded-lg text-[var(--purple-700)] bg-[var(--purple-50)] hover:bg-[var(--purple-100)] transition"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Super Admin Setup Readiness Banner */}
      {user?.roleType === 'super_admin' &&
        readiness &&
        (!readiness.validityConfigured ||
          !readiness.questionnairePublished ||
          !readiness.declarationsConfigured) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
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
      <ErrorBanner message={exportError} />

      {exportSuccess && (
        <div className="rounded-xl border border-[#BBE7D4] bg-[var(--green-bg)] dark:bg-emerald-950/40 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-[var(--green)] dark:text-emerald-300 flex items-center justify-between gap-3 no-print">
          <span>{exportSuccess}</span>
          <button
            type="button"
            onClick={() => setExportSuccess('')}
            className="text-xs font-bold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : data && cards ? (
        <>
          {/* 8 Real-Time KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200 relative overflow-hidden print-break-inside-avoid"
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: card.accent }}
                  />
                  <div className="pl-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--gray-500)] dark:text-slate-400 truncate">
                        {card.label}
                      </p>
                      <p
                        className="font-head text-3xl font-extrabold mt-1.5 leading-none"
                        style={{ color: card.accent }}
                      >
                        {card.value}
                      </p>
                      <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 mt-2 truncate">
                        {card.sub}
                      </p>
                    </div>
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Executive Quick Highlights Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3 print-break-inside-avoid">
              <div className="h-10 w-10 rounded-xl bg-[var(--purple-100)] text-[var(--purple-700)] flex items-center justify-center shrink-0">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Unique Companies</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections?.quickStats?.uniqueCompanies ?? 0}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3 print-break-inside-avoid">
              <div className="h-10 w-10 rounded-xl bg-[var(--purple-100)] text-[var(--purple-700)] flex items-center justify-center shrink-0">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--gray-500)]">Top BU / Area</p>
                <p className="font-head text-sm font-extrabold text-[var(--gray-900)] dark:text-white truncate">
                  {sections?.quickStats?.topBuArea || 'N/A'} ({sections?.quickStats?.topBuCount ?? 0})
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3 print-break-inside-avoid">
              <div className="h-10 w-10 rounded-xl bg-[var(--green-bg)] text-[var(--green)] flex items-center justify-center shrink-0">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Active Visitor Rate</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections?.quickStats?.activeRatePercent ?? 0}%
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[var(--border)] dark:border-slate-800 shadow-card flex items-center gap-3 print-break-inside-avoid">
              <div className="h-10 w-10 rounded-xl bg-[var(--amber-bg)] text-[var(--amber)] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--gray-500)]">Security Gate Checks Today</p>
                <p className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                  {sections?.quickStats?.todaysSecurityChecks ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* Smart Operational Alerts Panel */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card space-y-3 print-break-inside-avoid">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[var(--purple-700)]" />
                <h3 className="font-head text-sm font-extrabold text-[var(--gray-900)] dark:text-white">
                  Smart Operational &amp; Compliance Alerts
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--purple-50)] text-[var(--purple-700)] border border-[var(--purple-100)]">
                {alerts.length} Active Notice{alerts.length === 1 ? '' : 's'}
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--green-bg)]/50 border border-[#BBE7D4] flex items-center gap-3 text-xs text-[var(--green)] font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>
                  All clear — no expired passes, pending assessments, security bottlenecks, or incomplete visitor workflows in this range.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {alerts.map((alert) => {
                  const st = getAlertStyle(alert.severity);
                  const SevIcon = st.icon;
                  const canJump = !alert.permission || hasPermission(alert.permission);
                  return (
                    <div
                      key={alert.id}
                      className={`p-3.5 rounded-xl border flex items-start gap-3 transition hover:shadow-sm ${st.wrapper}`}
                    >
                      <SevIcon className={`h-5 w-5 shrink-0 mt-0.5 ${st.iconColor}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-[var(--gray-900)] dark:text-white">
                          {alert.title}
                        </p>
                        <p className="text-[11px] text-[var(--gray-700)] dark:text-slate-300 mt-0.5 leading-snug">
                          {alert.description}
                        </p>
                        {canJump && alert.route && (
                          <Link
                            to={alert.route}
                            className="no-print mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--purple-700)] dark:text-purple-300 hover:underline"
                          >
                            Open Module
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 8 Interactive Charts */}
          <DashboardChartsGrid charts={charts} cards={cards} />

          {/* 5 Live Activity Feeds */}
          <DashboardActivityGrid sections={sections} hasPermission={hasPermission} />
        </>
      ) : null}
    </div>
  );
}
