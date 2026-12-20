import React from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  ClipboardCheck,
  ShieldCheck,
  LogIn,
  LogOut,
  ArrowUpRight
} from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { StatusBadge } from '../common/StatusBadge';
import { formatDateTimeIST } from '../../utils/formatters';

function ActivitySection({ title, subtitle, icon: Icon, actionTo, actionLabel, items, emptyTitle, renderRow }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card hover:shadow-elevated transition-all duration-200 flex flex-col print-break-inside-avoid">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-[var(--purple-50)] dark:bg-purple-950/40 text-[var(--purple-700)] dark:text-purple-300 flex items-center justify-center shrink-0 border border-[var(--purple-100)] dark:border-purple-900">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-head text-sm font-extrabold text-[var(--gray-900)] dark:text-white truncate">
              {title}
            </h4>
            <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
              {subtitle}
            </p>
          </div>
        </div>
        {actionTo && (
          <Link
            to={actionTo}
            className="no-print shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[var(--purple-700)] bg-[var(--purple-50)] hover:bg-[var(--purple-100)] dark:bg-purple-950/40 dark:text-purple-300 transition"
          >
            {actionLabel}
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-4">
          <EmptyState title={emptyTitle} />
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, idx) => renderRow(item, idx))}
        </div>
      )}
    </div>
  );
}

export function DashboardActivityGrid({ sections, hasPermission }) {
  const canReports = hasPermission('view_reports');
  const canAssessments = hasPermission('view_assessment_panel');
  const canChecking = hasPermission('access_checking');

  const recentRegistrations = sections?.recentRegistrations || [];
  const latestAssessments = sections?.latestAssessmentActivities || [];
  const recentSecurityApprovals = sections?.recentSecurityApprovals || [];
  const recentCheckIns = sections?.recentCheckIns || [];
  const recentCheckOuts = sections?.recentCheckOuts || [];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-head text-base font-extrabold text-[var(--purple-900)] dark:text-purple-200">
          Live Operational Activity Feeds
        </h3>
        <p className="text-xs text-[var(--gray-500)] dark:text-slate-400">
          Real-time visitor registrations, assessments, security checks, active entries, and departures
        </p>
      </div>

      {/* Top Row: 3 columns on desktop */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* 1. Recently Registered Visitors */}
        <ActivitySection
          title="Recently Registered Visitors"
          subtitle="Latest visitor pass issuances"
          icon={UserPlus}
          actionTo={canReports ? '/reports' : null}
          actionLabel="Reports"
          items={recentRegistrations}
          emptyTitle="No recent visitor registrations"
          renderRow={(v) => (
            <div
              key={v.id}
              className="p-3 rounded-xl bg-[var(--bg-soft)] dark:bg-slate-800/60 border border-[var(--border)]/60 dark:border-slate-700/60 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                  {v.visitorName}{' '}
                  <span className="font-semibold text-[var(--purple-700)] dark:text-purple-300">
                    ({v.visitorId})
                  </span>
                </p>
                <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
                  {v.companyName} • {v.buArea}
                </p>
                <p className="text-[10.5px] text-[var(--gray-500)] mt-0.5">
                  {formatDateTimeIST(v.registrationTimestamp)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge status={v.validityStatus} />
                {canReports && (
                  <Link
                    to="/reports"
                    className="no-print text-[10.5px] font-bold text-[var(--purple-700)] hover:underline"
                  >
                    View Report
                  </Link>
                )}
              </div>
            </div>
          )}
        />

        {/* 2. Recently Completed Assessments */}
        <ActivitySection
          title="Recently Completed Assessments"
          subtitle="Latest safety evaluation submissions"
          icon={ClipboardCheck}
          actionTo={canAssessments ? '/assessment-panel' : null}
          actionLabel="Review"
          items={latestAssessments}
          emptyTitle="No completed assessments"
          renderRow={(a) => (
            <div
              key={a._id}
              className="p-3 rounded-xl bg-[var(--bg-soft)] dark:bg-slate-800/60 border border-[var(--border)]/60 dark:border-slate-700/60 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                  {a.visitorName}{' '}
                  {a.visitorCode && (
                    <span className="font-semibold text-[var(--purple-700)] dark:text-purple-300">
                      ({a.visitorCode})
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
                  {a.companyName} • Score: {a.obtainedMarks}/{a.maximumMarks} ({a.percentage}%)
                </p>
                <p className="text-[10.5px] text-[var(--gray-500)] mt-0.5">
                  {formatDateTimeIST(a.assessmentDate)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge status={a.assessmentStatus} />
                {canAssessments && (
                  <Link
                    to="/assessment-panel"
                    className="no-print text-[10.5px] font-bold text-[var(--purple-700)] hover:underline"
                  >
                    Inspect
                  </Link>
                )}
              </div>
            </div>
          )}
        />

        {/* 3. Recent Security Approvals / Verifications */}
        <ActivitySection
          title="Recent Security Verifications"
          subtitle="Gate validity lookups & cleared passes"
          icon={ShieldCheck}
          actionTo={canChecking ? '/checking' : null}
          actionLabel="Checking"
          items={recentSecurityApprovals}
          emptyTitle="No security verification activity"
          renderRow={(s) => (
            <div
              key={s.id}
              className="p-3 rounded-xl bg-[var(--bg-soft)] dark:bg-slate-800/60 border border-[var(--border)]/60 dark:border-slate-700/60 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                  {s.visitorName}{' '}
                  <span className="font-semibold text-[var(--purple-700)] dark:text-purple-300">
                    ({s.visitorId})
                  </span>
                </p>
                <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
                  {s.type} • {s.companyName}
                </p>
                <p className="text-[10.5px] text-[var(--gray-500)] mt-0.5">
                  {formatDateTimeIST(s.timestamp)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge
                  status={
                    s.status === 'Verified' || s.status === 'Active Pass'
                      ? 'Active'
                      : 'Pending'
                  }
                />
                {canChecking && (
                  <Link
                    to="/checking"
                    className="no-print text-[10.5px] font-bold text-[var(--purple-700)] hover:underline"
                  >
                    Verify Gate
                  </Link>
                )}
              </div>
            </div>
          )}
        />
      </div>

      {/* Bottom Row: 2 columns for Recent Check-ins & Recent Check-outs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 4. Recent Check-ins (Inside Premises) */}
        <ActivitySection
          title="Recent Check-ins (Currently Inside Premises)"
          subtitle="Active visitor passes valid on premises"
          icon={LogIn}
          actionTo={canChecking ? '/checking' : null}
          actionLabel="Gate Check"
          items={recentCheckIns}
          emptyTitle="No visitors currently inside premises"
          renderRow={(v) => (
            <div
              key={v.id}
              className="p-3 rounded-xl bg-[var(--green-bg)]/40 dark:bg-emerald-950/20 border border-[#BBE7D4]/70 dark:border-emerald-900 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                  {v.visitorName}{' '}
                  <span className="font-semibold text-[var(--green)]">({v.visitorId})</span>
                </p>
                <p className="text-[11px] text-[var(--gray-700)] dark:text-slate-300 truncate">
                  {v.companyName} • Host: {v.whomToMeet} ({v.buArea})
                </p>
                <p className="text-[10.5px] text-[var(--gray-500)] mt-0.5">
                  Valid Until: {formatDateTimeIST(v.expiryDate)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge status="Active" />
                {canChecking && (
                  <Link
                    to="/checking"
                    className="no-print text-[10.5px] font-bold text-[var(--green)] hover:underline"
                  >
                    Inspect Pass
                  </Link>
                )}
              </div>
            </div>
          )}
        />

        {/* 5. Recent Check-outs (Validity Completed / Expired) */}
        <ActivitySection
          title="Recent Check-outs (Validity Completed)"
          subtitle="Visitor passes whose validity window has concluded"
          icon={LogOut}
          actionTo={canReports ? '/reports' : null}
          actionLabel="Full Log"
          items={recentCheckOuts}
          emptyTitle="No completed or expired visitor passes"
          renderRow={(v) => (
            <div
              key={v.id}
              className="p-3 rounded-xl bg-[var(--bg-soft)] dark:bg-slate-800/60 border border-[var(--border)]/70 dark:border-slate-700/70 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--gray-900)] dark:text-white truncate">
                  {v.visitorName}{' '}
                  <span className="font-semibold text-[var(--red)]">({v.visitorId})</span>
                </p>
                <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 truncate">
                  {v.companyName} • {v.buArea}
                </p>
                <p className="text-[10.5px] text-[var(--red)] mt-0.5">
                  Completed / Expired: {formatDateTimeIST(v.expiryDate)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge status="Expired" />
                {canReports && (
                  <Link
                    to="/reports"
                    className="no-print text-[10.5px] font-bold text-[var(--purple-700)] hover:underline"
                  >
                    History
                  </Link>
                )}
              </div>
            </div>
          )}
        />
      </div>
    </div>
  );
}
