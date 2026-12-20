import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTableImport from 'jspdf-autotable';
import { formatDateTimeIST } from './formatters.js';
import { loadLogoAsDataUrl } from './exportUtils.js';

const autoTable =
  typeof autoTableImport === 'function' ? autoTableImport : autoTableImport?.default;

function getTodayIsoIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function getDateScopeLabel(startDate, endDate, presetLabel) {
  if (startDate || endDate) {
    return `${startDate || 'Beginning'} to ${endDate || 'Present'}${
      presetLabel ? ` (${presetLabel})` : ''
    }`;
  }
  return presetLabel && presetLabel !== 'All Time' ? presetLabel : 'All Recorded Dates';
}

function drawPdfBarChart(doc, { x, y, w, h, title, items = [], barColor = [124, 58, 237] }) {
  doc.setDrawColor(230, 228, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 6, 6, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(31, 36, 48);
  doc.setFont('helvetica', 'bold');
  doc.text(title, x + 10, y + 16);

  if (!items.length) {
    doc.setFontSize(8.5);
    doc.setTextColor(118, 124, 143);
    doc.setFont('helvetica', 'normal');
    doc.text('No records in selected date range.', x + 10, y + h / 2);
    return;
  }

  const plotX = x + 14;
  const plotY = y + 28;
  const plotW = w - 28;
  const plotH = h - 54;
  const slice = items.slice(-8);
  const maxVal = Math.max(1, ...slice.map((it) => Number(it.value || 0)));
  const slotW = plotW / slice.length;
  const barW = Math.min(20, Math.max(8, slotW * 0.55));

  // Baseline
  doc.setDrawColor(216, 218, 227);
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

  slice.forEach((it, idx) => {
    const val = Number(it.value || 0);
    const barH = Math.max(2, (val / maxVal) * (plotH - 12));
    const bx = plotX + idx * slotW + (slotW - barW) / 2;
    const by = plotY + plotH - barH;

    doc.setFillColor(...barColor);
    doc.roundedRect(bx, by, barW, barH, 2, 2, 'F');

    doc.setFontSize(7.5);
    doc.setTextColor(31, 36, 48);
    doc.setFont('helvetica', 'bold');
    doc.text(String(val), bx + barW / 2, by - 3, { align: 'center' });

    doc.setFontSize(6.5);
    doc.setTextColor(75, 80, 99);
    doc.setFont('helvetica', 'normal');
    const lbl = String(it.label || '').slice(-5);
    doc.text(lbl, bx + barW / 2, plotY + plotH + 10, { align: 'center' });
  });
}

function drawPdfHorizontalBars(doc, { x, y, w, h, title, items = [] }) {
  doc.setDrawColor(230, 228, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 6, 6, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(31, 36, 48);
  doc.setFont('helvetica', 'bold');
  doc.text(title, x + 10, y + 16);

  if (!items.length) {
    doc.setFontSize(8.5);
    doc.setTextColor(118, 124, 143);
    doc.setFont('helvetica', 'normal');
    doc.text('No data in selected range.', x + 10, y + h / 2);
    return;
  }

  const slice = items.slice(0, 5);
  const maxVal = Math.max(1, ...slice.map((it) => Number(it.value || 0)));
  const rowStartY = y + 32;
  const rowGap = (h - 42) / Math.max(1, slice.length);
  const trackX = x + 98;
  const trackW = w - 138;

  slice.forEach((it, idx) => {
    const ry = rowStartY + idx * rowGap;
    const val = Number(it.value || 0);
    const fillW = Math.max(2, (val / maxVal) * trackW);
    const label = String(it.label || 'N/A');
    const shortLabel = label.length > 16 ? `${label.slice(0, 15)}…` : label;

    doc.setFontSize(7.5);
    doc.setTextColor(75, 80, 99);
    doc.setFont('helvetica', 'normal');
    doc.text(shortLabel, x + 10, ry + 7);

    doc.setFillColor(246, 244, 254);
    doc.roundedRect(trackX, ry, trackW, 8, 2, 2, 'F');

    const color = it.color || [91, 33, 182];
    doc.setFillColor(...color);
    doc.roundedRect(trackX, ry, fillW, 8, 2, 2, 'F');

    doc.setFontSize(7.5);
    doc.setTextColor(31, 36, 48);
    doc.setFont('helvetica', 'bold');
    doc.text(String(val), trackX + trackW + 6, ry + 7);
  });
}

/**
 * Generates an enterprise A4 Portrait PDF dashboard report with Apollo Tyres branding,
 * live KPIs, embedded vector charts, smart alerts, and recent activity tables.
 */
export async function exportDashboardPdf({
  data,
  settings,
  user,
  startDate = '',
  endDate = '',
  presetLabel = 'All Time'
}) {
  if (!data?.summaryCards) {
    throw new Error('Dashboard analytics data is not loaded yet.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 32;
  const contentW = pageWidth - margin * 2;
  const appTitle = settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment';
  const scopeLabel = getDateScopeLabel(startDate, endDate, presetLabel);
  const generatedIst = formatDateTimeIST(new Date());
  const todayIso = getTodayIsoIST();
  const logoSrc = settings?.appearance?.logoUrl || '/favicon.png';
  const logoDataUrl = await loadLogoAsDataUrl(logoSrc);

  // Header Banner
  doc.setFillColor(59, 15, 99);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 82, pageWidth, 3, 'F');

  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 16, 48, 48, 6, 6, 'F');
      doc.addImage(logoDataUrl, 'PNG', margin + 4, 20, 40, 40, undefined, 'FAST');
    } catch {
      // Ignore logo decode fallback in headless Node environment
    }
  }

  const titleX = logoDataUrl ? margin + 62 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`${appTitle} — Dashboard Analytics Report`, titleX, 34);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(237, 233, 254);
  doc.text(`Date Scope: ${scopeLabel}`, titleX, 50);
  doc.text(
    `Generated (IST): ${generatedIst}   |   By: ${user?.name || 'Authorized User'}`,
    titleX,
    64
  );

  // KPI Cards Grid (8 metrics across 2 rows of 4)
  const cards = data.summaryCards || {};
  const charts = data.charts || {};
  const sections = data.sections || {};
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  const quickStats = sections.quickStats || {};

  const kpis = [
    { label: 'Total Visitors', val: cards.totalVisitors ?? 0, rgb: [59, 15, 99] },
    { label: 'Assess. Completed', val: cards.assessmentsCompleted ?? 0, rgb: [124, 58, 237] },
    { label: 'Assess. Pending', val: cards.assessmentsPending ?? 0, rgb: [180, 121, 12] },
    { label: 'Assess. Passed', val: cards.assessmentsPassed ?? 0, rgb: [29, 138, 94] },
    { label: 'Assess. Failed', val: cards.assessmentsFailed ?? 0, rgb: [194, 43, 61] },
    {
      label: 'Currently Inside',
      val: cards.currentlyInsidePremises ?? cards.activeVisitors ?? 0,
      rgb: [42, 99, 199]
    },
    {
      label: 'Checked Out / Ended',
      val: cards.visitorsCheckedOut ?? cards.expiredVisitors ?? 0,
      rgb: [91, 95, 112]
    },
    { label: 'Expired Passes', val: cards.expiredVisitors ?? 0, rgb: [194, 43, 61] }
  ];

  let cursorY = 100;
  const gap = 8;
  const cardW = (contentW - gap * 3) / 4;
  const cardH = 48;

  kpis.forEach((k, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const cx = margin + col * (cardW + gap);
    const cy = cursorY + row * (cardH + gap);

    doc.setDrawColor(230, 228, 240);
    doc.setFillColor(251, 250, 253);
    doc.roundedRect(cx, cy, cardW, cardH, 5, 5, 'FD');

    doc.setFillColor(...k.rgb);
    doc.rect(cx, cy + 4, 3, cardH - 8, 'F');

    doc.setFontSize(7.5);
    doc.setTextColor(118, 124, 143);
    doc.setFont('helvetica', 'bold');
    doc.text(k.label.toUpperCase(), cx + 10, cy + 16);

    doc.setFontSize(15);
    doc.setTextColor(...k.rgb);
    doc.text(String(k.val), cx + 10, cy + 36);
  });

  cursorY += cardH * 2 + gap + 12;

  // Quick KPI Highlight Strip
  doc.setFillColor(246, 244, 254);
  doc.setDrawColor(221, 214, 254);
  doc.roundedRect(margin, cursorY, contentW, 24, 4, 4, 'FD');
  doc.setFontSize(8);
  doc.setTextColor(91, 33, 182);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Avg Score: ${cards.averageAssessmentScore ?? 0}%   •   Active Rate: ${
      quickStats.activeRatePercent ?? 0
    }%   •   Unique Companies: ${quickStats.uniqueCompanies ?? 0}   •   Top BU: ${
      quickStats.topBuArea || 'N/A'
    }`,
    margin + 10,
    cursorY + 15
  );

  cursorY += 34;

  // Embedded Vector Charts Row
  const halfW = (contentW - 10) / 2;
  drawPdfBarChart(doc, {
    x: margin,
    y: cursorY,
    w: halfW,
    h: 132,
    title: 'Daily Visitor Registration Trend',
    items: (charts.dailyRegistration || []).map((d) => ({
      label: d.date,
      value: d.visitors
    })),
    barColor: [124, 58, 237]
  });

  drawPdfHorizontalBars(doc, {
    x: margin + halfW + 10,
    y: cursorY,
    w: halfW,
    h: 132,
    title: 'BU / Area-wise Visitors & Outcomes',
    items:
      (charts.buWiseStats || []).length > 0
        ? (charts.buWiseStats || []).map((b) => ({
            label: b.buArea || 'Unspecified',
            value: b.visitors,
            color: [91, 33, 182]
          }))
        : (charts.assessmentStatusBreakdown || []).map((s) => ({
            label: s.status,
            value: s.count,
            color:
              s.status === 'Passed'
                ? [29, 138, 94]
                : s.status === 'Failed'
                ? [194, 43, 61]
                : [124, 58, 237]
          }))
  });

  cursorY += 144;

  // Company-wise Breakdown Table on Page 1
  doc.setFontSize(10);
  doc.setTextColor(31, 36, 48);
  doc.setFont('helvetica', 'bold');
  doc.text('Top Visiting Companies / Contractors', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 6,
    margin: { left: margin, right: margin },
    head: [['Rank', 'Company Name', 'Visitors', 'Share %']],
    body:
      (charts.companyWiseStats || []).length > 0
        ? charts.companyWiseStats.slice(0, 6).map((c, idx) => [
            idx + 1,
            c.company || '—',
            c.visitors ?? 0,
            cards.totalVisitors > 0
              ? `${Math.round(((c.visitors || 0) / cards.totalVisitors) * 100)}%`
              : '0%'
          ])
        : [['—', 'No visiting company records in selected range.', '0', '0%']],
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [59, 15, 99], textColor: 255 }
  });

  // Page 2: Smart Alerts + Recent Activity
  doc.addPage();
  let y2 = margin;

  doc.setFontSize(11);
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.text('Smart Operational Alerts & Security Status', margin, y2);

  autoTable(doc, {
    startY: y2 + 6,
    margin: { left: margin, right: margin },
    head: [['Severity', 'Alert Title', 'Count', 'Details']],
    body:
      alerts.length > 0
        ? alerts.map((a) => [
            String(a.severity || 'info').toUpperCase(),
            a.title,
            a.count ?? 0,
            a.description
          ])
        : [['OK', 'All Clear', 0, 'No pending alerts or incomplete workflows detected.']],
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [91, 33, 182], textColor: 255 }
  });

  y2 = (doc.lastAutoTable?.finalY || y2 + 60) + 16;

  doc.setFontSize(11);
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.text('Recently Registered Visitors', margin, y2);

  autoTable(doc, {
    startY: y2 + 6,
    margin: { left: margin, right: margin },
    head: [['Visitor ID', 'Visitor Name', 'Company', 'BU / Area', 'Registered (IST)', 'Validity']],
    body:
      (sections.recentRegistrations || []).length > 0
        ? sections.recentRegistrations.map((v) => [
            v.visitorId || '—',
            v.visitorName || '—',
            v.companyName || '—',
            v.buArea || '—',
            formatDateTimeIST(v.registrationTimestamp),
            v.validityStatus || '—'
          ])
        : [['—', 'No recent registrations in range.', '—', '—', '—', '—']],
    styles: { fontSize: 7.5, cellPadding: 3.5 },
    headStyles: { fillColor: [59, 15, 99], textColor: 255 }
  });

  y2 = (doc.lastAutoTable?.finalY || y2 + 60) + 16;

  doc.setFontSize(11);
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.text('Recently Completed Assessments', margin, y2);

  autoTable(doc, {
    startY: y2 + 6,
    margin: { left: margin, right: margin },
    head: [['Visitor ID', 'Visitor Name', 'Company', 'Score', 'Percentage', 'Status']],
    body:
      (sections.latestAssessmentActivities || []).length > 0
        ? sections.latestAssessmentActivities.map((a) => [
            a.visitorCode || '—',
            a.visitorName || '—',
            a.companyName || '—',
            `${a.obtainedMarks ?? 0}/${a.maximumMarks ?? 0}`,
            `${a.percentage ?? 0}%`,
            a.assessmentStatus || 'Completed'
          ])
        : [['—', 'No completed assessments in range.', '—', '—', '—', '—']],
    styles: { fontSize: 7.5, cellPadding: 3.5 },
    headStyles: { fillColor: [91, 33, 182], textColor: 255 }
  });

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(230, 228, 240);
    doc.line(margin, pageHeight - 28, pageWidth - margin, pageHeight - 28);
    doc.setFontSize(7.5);
    doc.setTextColor(118, 124, 143);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Apollo Tyres Ltd. — ${appTitle} • Scope: ${scopeLabel}`,
      margin,
      pageHeight - 15
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 15, {
      align: 'right'
    });
  }

  const fileName = `Apollo_Tyres_Dashboard_Report_${todayIso}.pdf`;
  doc.save(fileName);
  return { ok: true, fileName, pageCount: totalPages };
}

/**
 * Generates an Excel (.xlsx) workbook of Dashboard analytics scoped to the active date filter.
 */
export function exportDashboardExcel({
  data,
  settings,
  startDate = '',
  endDate = '',
  presetLabel = 'All Time'
}) {
  if (!data?.summaryCards) {
    throw new Error('Dashboard analytics data is not loaded yet.');
  }

  const cards = data.summaryCards || {};
  const charts = data.charts || {};
  const sections = data.sections || {};
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];
  const quickStats = sections.quickStats || {};
  const todayIso = getTodayIsoIST();
  const scopeLabel = getDateScopeLabel(startDate, endDate, presetLabel);
  const appTitle = settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment';

  const workbook = XLSX.utils.book_new();

  // 1. Overview KPIs
  const overviewRows = [
    { Metric: 'Application', Value: appTitle },
    { Metric: 'Date Scope', Value: scopeLabel },
    { Metric: 'Generated On (IST)', Value: formatDateTimeIST(new Date()) },
    { Metric: 'Total Registered Visitors', Value: cards.totalVisitors ?? 0 },
    { Metric: 'Assessments Completed', Value: cards.assessmentsCompleted ?? 0 },
    { Metric: 'Assessments Pending', Value: cards.assessmentsPending ?? 0 },
    { Metric: 'Assessments Passed', Value: cards.assessmentsPassed ?? 0 },
    { Metric: 'Assessments Failed', Value: cards.assessmentsFailed ?? 0 },
    { Metric: 'Currently Inside Premises (Active Pass)', Value: cards.currentlyInsidePremises ?? cards.activeVisitors ?? 0 },
    { Metric: 'Visitors Checked Out / Validity Ended', Value: cards.visitorsCheckedOut ?? cards.expiredVisitors ?? 0 },
    { Metric: 'Expired Visitor Passes', Value: cards.expiredVisitors ?? 0 },
    { Metric: 'Average Assessment Score (%)', Value: cards.averageAssessmentScore ?? 0 },
    { Metric: 'Unique Visiting Companies', Value: quickStats.uniqueCompanies ?? 0 },
    { Metric: 'Top BU / Area', Value: `${quickStats.topBuArea || 'N/A'} (${quickStats.topBuCount || 0})` },
    { Metric: 'Active Visitor Rate (%)', Value: quickStats.activeRatePercent ?? 0 }
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(overviewRows), 'Overview KPIs');

  // 2. Daily & Weekly Trends
  const dailyRows = (charts.dailyRegistration || []).map((d) => ({
    Date: d.date,
    'Registered Visitors': d.visitors
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(dailyRows.length ? dailyRows : [{ Date: 'No Data', 'Registered Visitors': 0 }]),
    'Daily Registrations'
  );

  const weeklyRows = (charts.weeklyRegistration || []).map((w) => ({
    'ISO Week': w.week,
    'Registered Visitors': w.visitors
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(weeklyRows.length ? weeklyRows : [{ 'ISO Week': 'No Data', 'Registered Visitors': 0 }]),
    'Weekly Registrations'
  );

  // 3. Monthly & Check-In vs Check-Out
  const checkInOutRows = (charts.checkInVsCheckOut || []).map((row) => ({
    Date: row.date,
    'New Check-Ins / Active Issued': row.checkIns,
    'Validity Ended / Checked Out': row.checkOuts
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      checkInOutRows.length
        ? checkInOutRows
        : [{ Date: 'No Data', 'New Check-Ins / Active Issued': 0, 'Validity Ended / Checked Out': 0 }]
    ),
    'Check-In vs Check-Out'
  );

  // 4. Assessment Trends
  const assessTrendRows = (charts.assessmentCompletionTrend || []).map((t) => ({
    Date: t.date,
    Completed: t.completed,
    Passed: t.passed,
    Failed: t.failed,
    'Average Score (%)': t.avgScore
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      assessTrendRows.length
        ? assessTrendRows
        : [{ Date: 'No Data', Completed: 0, Passed: 0, Failed: 0, 'Average Score (%)': 0 }]
    ),
    'Assessment Trends'
  );

  // 5. BU & Company Breakdown
  const buRows = (charts.buWiseStats || []).map((b) => ({
    'BU / Area': b.buArea || 'Unspecified',
    Visitors: b.visitors
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(buRows.length ? buRows : [{ 'BU / Area': 'No Data', Visitors: 0 }]),
    'BU Wise Visitors'
  );

  const companyRows = (charts.companyWiseStats || []).map((c) => ({
    Company: c.company || 'Unspecified',
    Visitors: c.visitors
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(companyRows.length ? companyRows : [{ Company: 'No Data', Visitors: 0 }]),
    'Company Wise Visitors'
  );

  // 6. Recent Registrations & Smart Alerts
  const recentRegRows = (sections.recentRegistrations || []).map((v) => ({
    'Visitor ID': v.visitorId,
    'Visitor Name': v.visitorName,
    Company: v.companyName,
    'BU / Area': v.buArea,
    'Registered At (IST)': formatDateTimeIST(v.registrationTimestamp),
    'Validity Status': v.validityStatus
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      recentRegRows.length ? recentRegRows : [{ 'Visitor ID': 'No recent registrations' }]
    ),
    'Recent Visitors'
  );

  const alertRows = alerts.map((a) => ({
    Severity: a.severity,
    Title: a.title,
    Count: a.count,
    Description: a.description
  }));
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      alertRows.length ? alertRows : [{ Severity: 'ok', Title: 'All Clear', Count: 0, Description: 'No alerts' }]
    ),
    'Smart Alerts'
  );

  const fileName = `Apollo_Tyres_Dashboard_Report_${todayIso}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return { ok: true, fileName };
}
