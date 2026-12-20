import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { EmptyState } from '../common/EmptyState';

const VIOLET_PRIMARY = '#7C3AED';
const VIOLET_DEEP = '#5B21B6';
const VIOLET_DARK = '#3B0F63';
const GREEN_OK = '#1D8A5E';
const RED_ERR = '#C22B3D';
const AMBER_WARN = '#B4790C';
const BLUE_INFO = '#2A63C7';

const PASS_FAIL_COLORS = {
  Passed: GREEN_OK,
  Failed: RED_ERR,
  'Completed (Ungraded)': VIOLET_PRIMARY,
  'Pending Key': AMBER_WARN
};

function ChartCard({ title, subtitle, badge, children }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-[var(--border)] dark:border-slate-800 shadow-card hover:shadow-elevated transition-all duration-200 print-break-inside-avoid">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className="font-head text-sm font-extrabold text-[var(--gray-900)] dark:text-white truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11px] text-[var(--gray-500)] dark:text-slate-400 mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {badge && (
          <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[var(--purple-50)] text-[var(--purple-700)] border border-[var(--purple-100)] dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid #E6E4F0',
  boxShadow: '0 6px 20px rgba(59, 15, 99, 0.12)',
  fontSize: '12px'
};

export function DashboardChartsGrid({ charts, cards }) {
  const dailyRegistration = charts?.dailyRegistration || [];
  const weeklyRegistration = charts?.weeklyRegistration || [];
  const monthlyRegistration = charts?.monthlyRegistration || [];
  const assessmentPassVsFail = charts?.assessmentPassVsFail || [];
  const assessmentPerformance = charts?.assessmentPerformance || [];
  const buWiseStats = charts?.buWiseStats || [];
  const companyWiseStats = charts?.companyWiseStats || [];
  const checkInVsCheckOut = charts?.checkInVsCheckOut || [];
  const assessmentCompletionTrend = charts?.assessmentCompletionTrend || [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-head text-base font-extrabold text-[var(--purple-900)] dark:text-purple-200">
            Advanced Operational &amp; Safety Analytics
          </h3>
          <p className="text-xs text-[var(--gray-500)] dark:text-slate-400">
            Interactive visualizations powered by live MongoDB aggregation pipelines
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Daily Visitor Registration */}
        <ChartCard
          title="1. Daily Visitor Registration"
          subtitle="Daily visitor check-in volume (IST date)"
          badge={`${dailyRegistration.length} day(s)`}
        >
          {dailyRegistration.length === 0 ? (
            <EmptyState
              title="No daily registration data"
              description="Daily trends will populate once visitor passes are issued in this range."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyRegistration}>
                  <defs>
                    <linearGradient id="dailyRegGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={VIOLET_PRIMARY} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={VIOLET_PRIMARY} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10.5 }} tickFormatter={(v) => String(v).slice(-5)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="visitors"
                    name="Visitors"
                    stroke={VIOLET_PRIMARY}
                    strokeWidth={2.5}
                    fill="url(#dailyRegGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 2. Weekly Visitor Registration */}
        <ChartCard
          title="2. Weekly Visitor Registration"
          subtitle="Week-by-week visitor traffic (ISO week IST)"
          badge={`${weeklyRegistration.length} week(s)`}
        >
          {weeklyRegistration.length === 0 ? (
            <EmptyState
              title="No weekly registration data"
              description="Weekly registrations will appear once visitors are recorded."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyRegistration}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis dataKey="week" tick={{ fontSize: 10.5 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="visitors"
                    name="Registered Visitors"
                    fill={VIOLET_DEEP}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 3. Monthly Visitor Registration */}
        <ChartCard
          title="3. Monthly Visitor Registration"
          subtitle="Long-range monthly registration trajectory"
          badge={`${monthlyRegistration.length} month(s)`}
        >
          {monthlyRegistration.length === 0 ? (
            <EmptyState
              title="No monthly registration data"
              description="Monthly trends will populate as visitor registrations accumulate."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRegistration}>
                  <defs>
                    <linearGradient id="monthlyRegGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={VIOLET_DARK} stopOpacity={0.32} />
                      <stop offset="95%" stopColor={VIOLET_DARK} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="visitors"
                    name="Monthly Visitors"
                    stroke={VIOLET_DARK}
                    strokeWidth={2.5}
                    fill="url(#monthlyRegGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 4. Assessment Pass vs Fail (& Outcomes) */}
        <ChartCard
          title="4. Assessment Pass vs Fail & Outcomes"
          subtitle={`Average Score: ${cards?.averageAssessmentScore ?? 0}% across ${cards?.assessmentsCompleted ?? 0} assessments`}
          badge={`${cards?.assessmentsCompleted ?? 0} graded`}
        >
          {assessmentPassVsFail.length === 0 ? (
            <EmptyState
              title="No assessment outcomes yet"
              description="Pass/Fail outcome split renders automatically once assessments are evaluated."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={assessmentPassVsFail}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={88}
                    paddingAngle={3}
                    label
                  >
                    {assessmentPassVsFail.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={PASS_FAIL_COLORS[entry.name] || VIOLET_PRIMARY}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 5. BU / Area-wise Visitors */}
        <ChartCard
          title="5. BU / Area-wise Visitors"
          subtitle="Plant & operational area visitor distribution"
          badge={`${buWiseStats.length} BU(s)`}
        >
          {buWiseStats.length === 0 ? (
            <EmptyState
              title="No BU / Area visitor data"
              description="Business unit breakdown appears once visitors register."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={buWiseStats} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="buArea"
                    width={130}
                    tick={{ fontSize: 10.5 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="visitors"
                    name="Visitors"
                    fill={VIOLET_PRIMARY}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 6. Company-wise Visitor Statistics */}
        <ChartCard
          title="6. Company-wise Visitor Statistics"
          subtitle="Top visiting organizations and contractors"
          badge={`Top ${companyWiseStats.length}`}
        >
          {companyWiseStats.length === 0 ? (
            <EmptyState
              title="No company statistics available"
              description="Top organizations will appear after visitor registrations."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={companyWiseStats} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="company"
                    width={130}
                    tick={{ fontSize: 10.5 }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="visitors"
                    name="Visitors"
                    fill={VIOLET_DEEP}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 7. Check-in vs Check-out Analytics */}
        <ChartCard
          title="7. Check-in vs Check-out Analytics"
          subtitle="Daily issued passes (Check-in) vs validity completions (Check-out)"
          badge={`${cards?.activeVisitors ?? 0} inside`}
        >
          {checkInVsCheckOut.length === 0 ? (
            <EmptyState
              title="No check-in vs check-out timeline"
              description="Daily entries and pass completions appear here automatically."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={checkInVsCheckOut}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10.5 }} tickFormatter={(v) => String(v).slice(-5)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="checkIns"
                    name="Checked-In / Issued"
                    fill={GREEN_OK}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="checkOuts"
                    name="Checked-Out / Expired"
                    fill={BLUE_INFO}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 8. Visitor Assessment Completion Trends */}
        <ChartCard
          title="8. Visitor Assessment Completion Trends"
          subtitle="Daily completed assessments and average score (%) trajectory"
          badge={`${assessmentCompletionTrend.length} active day(s)`}
        >
          {assessmentCompletionTrend.length === 0 ? (
            <EmptyState
              title="No assessment trend data"
              description="Completion volume and score trends display once assessments are submitted."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={assessmentCompletionTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10.5 }} tickFormatter={(v) => String(v).slice(-5)} />
                  <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    yAxisId="left"
                    dataKey="completed"
                    name="Completed Assessments"
                    fill={VIOLET_PRIMARY}
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="avgScore"
                    name="Avg Score %"
                    stroke={AMBER_WARN}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Assessment Score Brackets Distribution Bar */}
      <ChartCard
        title="Assessment Score Bracket Distribution"
        subtitle="Distribution of visitor assessment scores across percentage tiers"
        badge="Score Analytics"
      >
        {cards?.assessmentsCompleted === 0 ? (
          <EmptyState
            title="No score distribution yet"
            description="Score brackets populate automatically as visitors complete safety assessments."
          />
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assessmentPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E4F0" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="Assessments"
                  fill={VIOLET_PRIMARY}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
