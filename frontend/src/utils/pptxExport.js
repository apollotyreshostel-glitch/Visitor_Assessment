import PptxGenJS from 'pptxgenjs';
import { formatDateTimeIST } from './formatters.js';
import { loadLogoAsDataUrl } from './exportUtils.js';

/**
 * Generates and downloads an executive widescreen 16:9 PowerPoint presentation (.pptx)
 * containing live Apollo Tyres Visitor Assessment dashboard statistics, charts, and tables.
 * Mirrors the Trainee Hostel Management executive presentation style and Apollo Tyres branding.
 */
export async function exportDashboardPptx({
  data,
  settings,
  user,
  startDate = '',
  endDate = ''
}) {
  if (!data || !data.summaryCards) {
    throw new Error('Dashboard analytics data is not loaded yet.');
  }

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'WIDESCREEN_16_9', width: 13.333, height: 7.5 });
  pptx.layout = 'WIDESCREEN_16_9';

  const appTitle = settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment';
  const orgName = 'APOLLO TYRES LTD';
  const logoSrc = settings?.appearance?.logoUrl || '/favicon.png';
  const logoDataUrl = await loadLogoAsDataUrl(logoSrc);

  pptx.author = orgName;
  pptx.company = orgName;
  pptx.title = `${appTitle} - Dashboard Analytics Report`;

  const now = new Date();
  const reportDate = now.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const reportDateTime = formatDateTimeIST(now);
  const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  const dateScopeLabel =
    startDate || endDate
      ? `${startDate || 'Beginning'} to ${endDate || 'Present'}`
      : 'All Recorded Dates (Live)';

  // Executive Theme Colors (Apollo Tyres Corporate Violet Palette)
  const COLOR_HEADER_BG = '2E1065';
  const COLOR_HEADER_MID = '4C1D95';
  const COLOR_ACCENT = '7C3AED';
  const COLOR_GOLD = 'B4790C';
  const COLOR_GOLD_BRIGHT = 'F59E0B';
  const COLOR_SUCCESS = '1D8A5E';
  const COLOR_DANGER = 'C22B3D';
  const COLOR_MUTED = '64748B';
  const COLOR_TEXT_DARK = '1E1B4B';
  const COLOR_BORDER = 'E2E8F0';
  const COLOR_CARD_BG = 'FFFFFF';
  const COLOR_PURPLE_LIGHT = 'F5F3FF';
  const COLOR_PURPLE_BORDER = 'DDD6FE';

  const cards = data.summaryCards || {};
  const charts = data.charts || {};
  const sections = data.sections || {};
  const quickStats = sections.quickStats || {};

  const totalVisitors = Number(cards.totalVisitors || 0);
  const todaysVisitors = Number(cards.todaysVisitors || 0);
  const activeVisitors = Number(cards.activeVisitors || 0);
  const expiredVisitors = Number(cards.expiredVisitors || 0);
  const assessmentsCompleted = Number(cards.assessmentsCompleted || 0);
  const assessmentsPending = Number(cards.assessmentsPending || 0);
  const assessmentsPassed = Number(cards.assessmentsPassed || 0);
  const assessmentsFailed = Number(cards.assessmentsFailed || 0);
  const assessmentsCompletedOnly = Number(cards.assessmentsCompletedOnly || 0);
  const pendingAnswerKeyCount = Number(cards.pendingAnswerKeyCount || 0);
  const avgScore = Number(cards.averageAssessmentScore || 0);

  const buWiseStats = Array.isArray(charts.buWiseStats) ? charts.buWiseStats : [];
  const companyWiseStats = Array.isArray(charts.companyWiseStats) ? charts.companyWiseStats : [];
  const dailyRegistration = Array.isArray(charts.dailyRegistration) ? charts.dailyRegistration : [];
  const monthlyRegistration = Array.isArray(charts.monthlyRegistration)
    ? charts.monthlyRegistration
    : [];
  const assessmentPerformance = Array.isArray(charts.assessmentPerformance)
    ? charts.assessmentPerformance
    : [];
  const recentRegistrations = Array.isArray(sections.recentRegistrations)
    ? sections.recentRegistrations
    : [];
  const latestAssessments = Array.isArray(sections.latestAssessmentActivities)
    ? sections.latestAssessmentActivities
    : [];
  const recentlyExpired = Array.isArray(sections.recentlyExpired) ? sections.recentlyExpired : [];

  const hasDeptOrCompanyData = buWiseStats.length > 0 || companyWiseStats.length > 0;
  const totalSlides = hasDeptOrCompanyData ? 7 : 6;

  const addSlideHeader = (slide, title, category = 'DASHBOARD ANALYTICS') => {
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.9,
      fill: { color: COLOR_HEADER_BG }
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0.9,
      w: 13.333,
      h: 0.05,
      fill: { color: COLOR_ACCENT }
    });

    slide.addText(category.toUpperCase(), {
      x: 0.6,
      y: 0.12,
      w: 7.5,
      h: 0.25,
      fontSize: 9.5,
      color: 'C4B5FD',
      bold: true,
      fontFace: 'Arial'
    });

    slide.addText(title, {
      x: 0.6,
      y: 0.36,
      w: 8.5,
      h: 0.46,
      fontSize: 17,
      color: 'FFFFFF',
      bold: true,
      fontFace: 'Arial'
    });

    const rightTagX = logoDataUrl ? 6.8 : 7.3;
    const rightTagW = logoDataUrl ? 5.0 : 5.4;
    slide.addText(`${orgName} · ${reportDate}`, {
      x: rightTagX,
      y: 0.32,
      w: rightTagW,
      h: 0.35,
      fontSize: 10,
      color: 'DDD6FE',
      align: 'right',
      fontFace: 'Arial'
    });

    if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
      try {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 12.0,
          y: 0.12,
          w: 0.72,
          h: 0.66,
          rectRadius: 0.08,
          fill: { color: 'FFFFFF' }
        });
        slide.addImage({
          data: logoDataUrl,
          x: 12.06,
          y: 0.17,
          w: 0.6,
          h: 0.56,
          sizing: { type: 'contain', w: 0.6, h: 0.56 }
        });
      } catch {
        // Ignore non-renderable image data
      }
    }
  };

  const addSlideFooter = (slide, pageNum, customNote = '') => {
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 7.0,
      w: 12.133,
      h: 0,
      line: { color: COLOR_BORDER, width: 1 }
    });

    const note =
      customNote ||
      `Confidential · ${appTitle} · Generated on ${reportDateTime}`;
    slide.addText(note, {
      x: 0.6,
      y: 7.06,
      w: 9.8,
      h: 0.3,
      fontSize: 9,
      color: COLOR_MUTED,
      fontFace: 'Arial'
    });

    slide.addText(`Slide ${pageNum} of ${totalSlides}`, {
      x: 10.6,
      y: 7.06,
      w: 2.133,
      h: 0.3,
      fontSize: 9,
      color: COLOR_MUTED,
      align: 'right',
      bold: true,
      fontFace: 'Arial'
    });
  };

  const addEmptyPanel = (slide, x, y, w, h, title, message) => {
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w,
      h,
      rectRadius: 0.08,
      fill: { color: COLOR_PURPLE_LIGHT },
      line: { color: COLOR_PURPLE_BORDER, width: 1 }
    });
    slide.addText(title, {
      x: x + 0.3,
      y: y + h * 0.36,
      w: w - 0.6,
      h: 0.35,
      fontSize: 13,
      bold: true,
      color: COLOR_HEADER_MID,
      align: 'center',
      fontFace: 'Arial'
    });
    slide.addText(message, {
      x: x + 0.3,
      y: y + h * 0.5,
      w: w - 0.6,
      h: 0.45,
      fontSize: 10,
      color: COLOR_MUTED,
      align: 'center',
      fontFace: 'Arial'
    });
  };

  let slideCursor = 1;

  // ---------------- SLIDE 1: Cover Page ----------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: COLOR_HEADER_BG };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.35,
      h: 7.5,
      fill: { color: COLOR_ACCENT }
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.35,
      y: 0,
      w: 0.15,
      h: 7.5,
      fill: { color: COLOR_GOLD_BRIGHT }
    });

    if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
      try {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 11.15,
          y: 0.9,
          w: 1.35,
          h: 1.35,
          rectRadius: 0.12,
          fill: { color: 'FFFFFF' }
        });
        slide.addImage({
          data: logoDataUrl,
          x: 11.27,
          y: 1.02,
          w: 1.11,
          h: 1.11,
          sizing: { type: 'contain', w: 1.11, h: 1.11 }
        });
      } catch {
        // Ignore non-renderable image data
      }
    }

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 1.2,
      y: 1.05,
      w: 5.8,
      h: 0.48,
      rectRadius: 0.24,
      fill: { color: COLOR_HEADER_MID }
    });
    slide.addText(`CORPORATE SAFETY & COMPLIANCE · ${orgName}`, {
      x: 1.32,
      y: 1.1,
      w: 5.56,
      h: 0.38,
      fontSize: 10,
      color: 'E9D5FF',
      bold: true,
      fontFace: 'Arial'
    });

    slide.addText(`${appTitle}\nDashboard Analytics Report`, {
      x: 1.2,
      y: 1.8,
      w: 9.6,
      h: 1.65,
      fontSize: 32,
      color: 'FFFFFF',
      bold: true,
      fontFace: 'Arial',
      lineSpacing: 38
    });

    slide.addText(
      'Executive Overview of Visitor Registrations, Pass Validity, Safety Assessment Performance & Site Activity',
      {
        x: 1.2,
        y: 3.6,
        w: 10.6,
        h: 0.5,
        fontSize: 13.5,
        color: 'DDD6FE',
        fontFace: 'Arial'
      }
    );

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 1.2,
      y: 4.4,
      w: 10.9,
      h: 1.85,
      rectRadius: 0.1,
      fill: { color: '1E1138' },
      line: { color: COLOR_ACCENT, width: 1.5 }
    });

    const metaFields = [
      { label: 'APPLICATION', val: appTitle },
      { label: 'GENERATED DATE & TIME (IST)', val: reportDateTime },
      {
        label: 'GENERATED BY',
        val: `${user?.name || 'Authorized User'} (${user?.userId || user?.email || 'portal'})`
      },
      { label: 'REPORT FILTER SCOPE', val: dateScopeLabel }
    ];

    metaFields.forEach((m, idx) => {
      const colX = 1.6 + (idx % 2) * 5.25;
      const rowY = 4.65 + Math.floor(idx / 2) * 0.78;
      slide.addText(m.label, {
        x: colX,
        y: rowY,
        w: 4.9,
        h: 0.22,
        fontSize: 9,
        color: 'C4B5FD',
        bold: true,
        fontFace: 'Arial'
      });
      slide.addText(m.val, {
        x: colX,
        y: rowY + 0.22,
        w: 4.9,
        h: 0.34,
        fontSize: 11.5,
        color: 'FFFFFF',
        bold: true,
        fontFace: 'Arial'
      });
    });

    slide.addText(`Confidential · ${orgName} Visitor Safety & Compliance Portal`, {
      x: 1.2,
      y: 6.9,
      w: 10.9,
      h: 0.3,
      fontSize: 9.5,
      color: 'A78BFA',
      fontFace: 'Arial'
    });
  }

  // ---------------- SLIDE 2: Overall Dashboard Summary ----------------
  {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'Overall Dashboard Summary & Key Metrics', 'EXECUTIVE SUMMARY');

    const activeRate = quickStats.activeRatePercent ?? (totalVisitors > 0 ? Math.round((activeVisitors / totalVisitors) * 100) : 0);
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 1.15,
      w: 12.133,
      h: 0.85,
      rectRadius: 0.08,
      fill: { color: COLOR_PURPLE_LIGHT },
      line: { color: COLOR_PURPLE_BORDER, width: 1 }
    });
    slide.addText(
      `Dashboard Snapshot (${dateScopeLabel}): ${totalVisitors} total visitor registrations recorded across ${quickStats.uniqueCompanies ?? 0} unique companies, with ${activeVisitors} active passes (${activeRate}% active rate) and ${expiredVisitors} expired passes. ${assessmentsCompleted} safety assessments completed with an average score of ${avgScore}%.`,
      {
        x: 0.8,
        y: 1.24,
        w: 11.73,
        h: 0.68,
        fontSize: 11,
        color: COLOR_TEXT_DARK,
        lineSpacing: 16,
        fontFace: 'Arial'
      }
    );

    const kpiCards = [
      {
        label: 'Total Registered Visitors',
        val: String(totalVisitors),
        sub: `${todaysVisitors} registered today`,
        color: COLOR_HEADER_BG
      },
      {
        label: 'Active Visitor Passes',
        val: String(activeVisitors),
        sub: `${activeRate}% active pass rate`,
        color: COLOR_SUCCESS
      },
      {
        label: 'Expired Visitor Passes',
        val: String(expiredVisitors),
        sub: 'Past configured validity',
        color: COLOR_DANGER
      },
      {
        label: 'Assessments Completed',
        val: String(assessmentsCompleted),
        sub: `${quickStats.todaysAssessments ?? 0} completed today`,
        color: COLOR_ACCENT
      },
      {
        label: 'Assessments Pending',
        val: String(assessmentsPending),
        sub:
          pendingAnswerKeyCount > 0
            ? `${pendingAnswerKeyCount} pending answer key`
            : 'Unassessed / pending evaluation',
        color: assessmentsPending > 0 ? COLOR_GOLD : COLOR_MUTED
      },
      {
        label: 'Pass / Fail & Avg Score',
        val: `${avgScore}%`,
        sub: `Passed: ${assessmentsPassed} · Failed: ${assessmentsFailed} · Completed: ${assessmentsCompletedOnly}`,
        color: COLOR_HEADER_MID
      }
    ];

    kpiCards.forEach((kpi, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cardX = 0.6 + col * 4.15;
      const cardY = 2.2 + row * 2.22;
      const cardW = 3.85;
      const cardH = 2.02;

      slide.addShape(pptx.ShapeType.roundRect, {
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        rectRadius: 0.08,
        fill: { color: COLOR_CARD_BG },
        line: { color: COLOR_BORDER, width: 1 }
      });
      slide.addShape(pptx.ShapeType.rect, {
        x: cardX,
        y: cardY,
        w: 0.14,
        h: cardH,
        fill: { color: kpi.color }
      });

      slide.addText(kpi.label, {
        x: cardX + 0.32,
        y: cardY + 0.24,
        w: cardW - 0.45,
        h: 0.32,
        fontSize: 11,
        color: COLOR_MUTED,
        bold: true,
        fontFace: 'Arial'
      });
      slide.addText(kpi.val, {
        x: cardX + 0.32,
        y: cardY + 0.62,
        w: cardW - 0.45,
        h: 0.68,
        fontSize: 28,
        color: kpi.color,
        bold: true,
        fontFace: 'Arial'
      });
      slide.addText(kpi.sub, {
        x: cardX + 0.32,
        y: cardY + 1.42,
        w: cardW - 0.45,
        h: 0.38,
        fontSize: 9.5,
        color: COLOR_MUTED,
        fontFace: 'Arial'
      });
    });

    addSlideFooter(slide, slideCursor);
  }

  // ---------------- SLIDE 3: Visitor Analytics (Date-wise Trend & Validity Split) ----------------
  {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'Visitor Registration & Validity Analytics', 'VISITOR ANALYTICS');

    const trendPoints =
      dailyRegistration.length > 0
        ? dailyRegistration.map((d) => ({ label: d.date, value: d.visitors }))
        : monthlyRegistration.map((m) => ({ label: m.month, value: m.visitors }));

    const trendTitle =
      dailyRegistration.length > 0
        ? 'Date-wise Visitor Registrations'
        : 'Monthly Visitor Registrations';

    // Left Card: Date-wise / Monthly Bar Chart
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 1.18,
      w: 7.45,
      h: 4.55,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText(trendTitle, {
      x: 0.85,
      y: 1.3,
      w: 6.9,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    if (trendPoints.length > 0) {
      slide.addChart(
        pptx.ChartType.bar,
        [
          {
            name: 'Registered Visitors',
            labels: trendPoints.map((p) => p.label),
            values: trendPoints.map((p) => p.value)
          }
        ],
        {
          x: 0.8,
          y: 1.7,
          w: 7.05,
          h: 3.85,
          barDir: 'col',
          chartColors: [COLOR_ACCENT],
          showLegend: false,
          showValue: true,
          dataLabelColor: COLOR_TEXT_DARK,
          dataLabelFontSize: 9,
          catAxisLabelFontSize: 8.5,
          valAxisLabelFontSize: 9,
          valGridLine: { color: 'ECE9F5', style: 'dash' }
        }
      );
    } else {
      addEmptyPanel(
        slide,
        0.85,
        1.75,
        6.95,
        3.75,
        'No Date-wise Registration Data',
        'Visitor trend charts will render automatically once registrations are recorded.'
      );
    }

    // Right Card: Active vs Expired Doughnut Chart
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 8.28,
      y: 1.18,
      w: 4.45,
      h: 4.55,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText('Active vs Expired Visitor Passes', {
      x: 8.5,
      y: 1.3,
      w: 4.0,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    if (totalVisitors > 0) {
      slide.addChart(
        pptx.ChartType.doughnut,
        [
          {
            name: 'Pass Validity',
            labels: ['Active', 'Expired'],
            values: [activeVisitors, expiredVisitors]
          }
        ],
        {
          x: 8.45,
          y: 1.75,
          w: 4.1,
          h: 3.75,
          chartColors: [COLOR_SUCCESS, COLOR_DANGER],
          showLegend: true,
          legendPos: 'b',
          showPercent: true,
          showValue: true,
          dataLabelFontSize: 10,
          holeSize: 55
        }
      );
    } else {
      addEmptyPanel(
        slide,
        8.5,
        1.75,
        4.0,
        3.75,
        'No Visitor Validity Data',
        'Active vs Expired ratios will appear once visitors register.'
      );
    }

    // Bottom Strip: 4 Quick Visitor Metrics
    const stripItems = [
      { label: "Today's Visitors", val: String(todaysVisitors), color: COLOR_HEADER_MID },
      {
        label: 'Active Pass Rate',
        val: `${quickStats.activeRatePercent ?? 0}%`,
        color: COLOR_SUCCESS
      },
      {
        label: 'Unique Companies',
        val: String(quickStats.uniqueCompanies ?? 0),
        color: COLOR_ACCENT
      },
      {
        label: 'Top BU / Area',
        val: `${quickStats.topBuArea || 'N/A'} (${quickStats.topBuCount || 0})`,
        color: COLOR_HEADER_BG
      }
    ];

    stripItems.forEach((st, idx) => {
      const bx = 0.6 + idx * 3.09;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: bx,
        y: 5.9,
        w: 2.86,
        h: 0.92,
        rectRadius: 0.06,
        fill: { color: COLOR_PURPLE_LIGHT },
        line: { color: COLOR_PURPLE_BORDER, width: 1 }
      });
      slide.addText(st.label, {
        x: bx + 0.18,
        y: 5.98,
        w: 2.5,
        h: 0.24,
        fontSize: 9.5,
        bold: true,
        color: COLOR_MUTED,
        fontFace: 'Arial'
      });
      slide.addText(st.val, {
        x: bx + 0.18,
        y: 6.26,
        w: 2.5,
        h: 0.42,
        fontSize: 13.5,
        bold: true,
        color: st.color,
        fontFace: 'Arial'
      });
    });

    addSlideFooter(slide, slideCursor);
  }

  // ---------------- SLIDE 4: Assessment Analytics (Score Distribution & Pass/Fail) ----------------
  {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'Safety Assessment Performance & Outcome Analytics', 'ASSESSMENT ANALYTICS');

    // Left Card: Assessment Score Distribution Bar Chart
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 1.18,
      w: 7.45,
      h: 5.6,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText('Assessment Score Distribution', {
      x: 0.85,
      y: 1.32,
      w: 6.9,
      h: 0.3,
      fontSize: 12.5,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    if (assessmentsCompleted > 0 && assessmentPerformance.length > 0) {
      slide.addChart(
        pptx.ChartType.bar,
        [
          {
            name: 'Assessments',
            labels: assessmentPerformance.map((p) => p.range),
            values: assessmentPerformance.map((p) => p.count)
          }
        ],
        {
          x: 0.8,
          y: 1.75,
          w: 7.05,
          h: 4.8,
          barDir: 'col',
          chartColors: [COLOR_HEADER_MID],
          showLegend: false,
          showValue: true,
          dataLabelColor: COLOR_TEXT_DARK,
          dataLabelFontSize: 10,
          catAxisLabelFontSize: 10,
          valAxisLabelFontSize: 9.5,
          valGridLine: { color: 'ECE9F5', style: 'dash' }
        }
      );
    } else {
      addEmptyPanel(
        slide,
        0.85,
        1.8,
        6.95,
        4.7,
        'No Completed Assessments Yet',
        'Score distribution brackets will display once visitors submit assessments.'
      );
    }

    // Right Top: Outcome Breakdown Doughnut Chart or Summary
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 8.28,
      y: 1.18,
      w: 4.45,
      h: 3.35,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText('Pass / Fail & Completion Breakdown', {
      x: 8.5,
      y: 1.32,
      w: 4.0,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    const outcomeSlices = [
      { label: 'Passed', value: assessmentsPassed, color: COLOR_SUCCESS },
      { label: 'Failed', value: assessmentsFailed, color: COLOR_DANGER },
      { label: 'Completed', value: assessmentsCompletedOnly, color: COLOR_ACCENT },
      { label: 'Pending Key', value: pendingAnswerKeyCount, color: COLOR_GOLD_BRIGHT }
    ].filter((s) => s.value > 0);

    if (outcomeSlices.length > 0) {
      slide.addChart(
        pptx.ChartType.doughnut,
        [
          {
            name: 'Assessment Status',
            labels: outcomeSlices.map((s) => s.label),
            values: outcomeSlices.map((s) => s.value)
          }
        ],
        {
          x: 8.42,
          y: 1.72,
          w: 4.15,
          h: 2.68,
          chartColors: outcomeSlices.map((s) => s.color),
          showLegend: true,
          legendPos: 'b',
          showPercent: true,
          showValue: true,
          dataLabelFontSize: 9.5,
          holeSize: 52
        }
      );
    } else {
      addEmptyPanel(
        slide,
        8.5,
        1.75,
        4.0,
        2.58,
        'No Outcome Data Yet',
        'Pass/fail metrics will populate after completed assessments.'
      );
    }

    // Right Bottom: Key Assessment Summary Table
    const assessSummaryRows = [
      [
        { text: 'Assessment Metric', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Count / Value', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'right' } }
      ],
      [
        { text: 'Assessments Completed', options: { fill: { color: 'FFFFFF' } } },
        { text: String(assessmentsCompleted), options: { align: 'right', bold: true, color: COLOR_HEADER_BG, fill: { color: 'FFFFFF' } } }
      ],
      [
        { text: 'Passed', options: { fill: { color: COLOR_PURPLE_LIGHT } } },
        { text: String(assessmentsPassed), options: { align: 'right', bold: true, color: COLOR_SUCCESS, fill: { color: COLOR_PURPLE_LIGHT } } }
      ],
      [
        { text: 'Failed', options: { fill: { color: 'FFFFFF' } } },
        { text: String(assessmentsFailed), options: { align: 'right', bold: true, color: COLOR_DANGER, fill: { color: 'FFFFFF' } } }
      ],
      [
        { text: 'Pending / Unassessed', options: { fill: { color: COLOR_PURPLE_LIGHT } } },
        { text: String(assessmentsPending), options: { align: 'right', bold: true, color: COLOR_GOLD, fill: { color: COLOR_PURPLE_LIGHT } } }
      ],
      [
        { text: 'Average Score', options: { fill: { color: 'FFFFFF' }, bold: true } },
        { text: `${avgScore}%`, options: { align: 'right', bold: true, color: COLOR_ACCENT, fill: { color: 'FFFFFF' } } }
      ]
    ];

    slide.addTable(assessSummaryRows, {
      x: 8.28,
      y: 4.68,
      w: 4.45,
      colW: [2.85, 1.6],
      border: { color: COLOR_BORDER, width: 1 },
      fontSize: 9.5,
      fontFace: 'Arial',
      autoPage: false
    });

    addSlideFooter(slide, slideCursor);
  }

  // ---------------- SLIDE 5: Department / BU & Company Analytics (only if data exists) ----------------
  if (hasDeptOrCompanyData) {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'BU / Area & Organization-wise Visitor Analytics', 'DEPARTMENT & COMPANY BREAKDOWN');

    // Left: BU / Area-wise Bar Chart
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 1.18,
      w: 6.0,
      h: 5.6,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText('BU / Area of Visit Distribution', {
      x: 0.85,
      y: 1.32,
      w: 5.5,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    if (buWiseStats.length > 0) {
      slide.addChart(
        pptx.ChartType.bar,
        [
          {
            name: 'Visitors',
            labels: buWiseStats.map((b) => String(b.buArea || 'Unspecified')),
            values: buWiseStats.map((b) => b.visitors)
          }
        ],
        {
          x: 0.8,
          y: 1.75,
          w: 5.6,
          h: 4.8,
          barDir: 'bar',
          chartColors: [COLOR_ACCENT],
          showLegend: false,
          showValue: true,
          dataLabelColor: COLOR_TEXT_DARK,
          dataLabelFontSize: 9.5,
          catAxisLabelFontSize: 9,
          valAxisLabelFontSize: 9,
          valGridLine: { color: 'ECE9F5', style: 'dash' }
        }
      );
    } else {
      addEmptyPanel(
        slide,
        0.85,
        1.8,
        5.5,
        4.7,
        'No BU / Area Data',
        'BU-wise statistics will display when visitors register.'
      );
    }

    // Right: Top Visiting Companies Table + Summary
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 6.85,
      y: 1.18,
      w: 5.88,
      h: 5.6,
      rectRadius: 0.08,
      fill: { color: COLOR_CARD_BG },
      line: { color: COLOR_BORDER, width: 1 }
    });
    slide.addText('Top Visiting Companies / Contractors', {
      x: 7.1,
      y: 1.32,
      w: 5.4,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    if (companyWiseStats.length > 0) {
      const compTable = [
        [
          { text: '#', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } },
          { text: 'Company Name', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
          { text: 'Visitors', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } },
          { text: 'Share %', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } }
        ]
      ];
      companyWiseStats.slice(0, 8).forEach((c, idx) => {
        const isAlt = idx % 2 === 1;
        const sharePct = totalVisitors > 0 ? Math.round((c.visitors / totalVisitors) * 100) : 0;
        compTable.push([
          { text: String(idx + 1), options: { align: 'center', bold: true, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: String(c.company || '—'), options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' }, color: COLOR_TEXT_DARK } },
          { text: String(c.visitors), options: { align: 'center', bold: true, color: COLOR_HEADER_MID, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: `${sharePct}%`, options: { align: 'center', fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } }
        ]);
      });

      slide.addTable(compTable, {
        x: 7.08,
        y: 1.78,
        w: 5.42,
        colW: [0.55, 2.97, 0.95, 0.95],
        border: { color: COLOR_BORDER, width: 1 },
        fontSize: 9.5,
        fontFace: 'Arial',
        autoPage: false
      });
    } else {
      addEmptyPanel(
        slide,
        7.1,
        1.8,
        5.38,
        4.7,
        'No Company Data',
        'Organization breakdown will appear once visitors register.'
      );
    }

    addSlideFooter(slide, slideCursor);
  }

  // ---------------- SLIDE 6: Recent Visitor & Assessment Activity ----------------
  {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'Recent Visitor Registrations & Assessment Activity', 'RECENT ACTIVITY');

    // Top Table: Recent Visitor Registrations
    slide.addText('Recent Visitor Registrations', {
      x: 0.6,
      y: 1.12,
      w: 12.133,
      h: 0.28,
      fontSize: 11.5,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    const regRows = [
      [
        { text: 'Visitor ID', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Visitor Name', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Company', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'BU / Area', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Registered At (IST)', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Validity', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } }
      ]
    ];

    if (recentRegistrations.length > 0) {
      recentRegistrations.slice(0, 5).forEach((v, idx) => {
        const isAlt = idx % 2 === 1;
        const isAct = v.validityStatus === 'Active';
        regRows.push([
          { text: v.visitorId || '—', options: { bold: true, color: COLOR_HEADER_MID, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: v.visitorName || '—', options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: v.companyName || '—', options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: v.buArea || '—', options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: formatDateTimeIST(v.registrationTimestamp), options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: v.validityStatus || '—', options: { align: 'center', bold: true, color: isAct ? COLOR_SUCCESS : COLOR_DANGER, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } }
        ]);
      });
    } else {
      regRows.push([
        { text: 'No recent visitor registrations in this range.', options: { colspan: 6, align: 'center', color: COLOR_MUTED } }
      ]);
    }

    slide.addTable(regRows, {
      x: 0.6,
      y: 1.44,
      w: 12.133,
      colW: [1.85, 2.35, 2.45, 2.1, 2.25, 1.133],
      border: { color: COLOR_BORDER, width: 1 },
      fontSize: 9,
      fontFace: 'Arial',
      autoPage: false
    });

    // Bottom Table: Latest Assessment Activities
    slide.addText('Latest Safety Assessment Submissions', {
      x: 0.6,
      y: 4.05,
      w: 12.133,
      h: 0.28,
      fontSize: 11.5,
      bold: true,
      color: COLOR_TEXT_DARK,
      fontFace: 'Arial'
    });

    const assessRows = [
      [
        { text: 'Visitor Name', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Company', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF' } },
        { text: 'Paper Ver.', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } },
        { text: 'Score', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } },
        { text: 'Percentage', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } },
        { text: 'Status', options: { bold: true, fill: { color: COLOR_HEADER_BG }, color: 'FFFFFF', align: 'center' } }
      ]
    ];

    if (latestAssessments.length > 0) {
      latestAssessments.slice(0, 5).forEach((a, idx) => {
        const isAlt = idx % 2 === 1;
        const stColor =
          a.assessmentStatus === 'Passed' || a.assessmentStatus === 'Completed'
            ? COLOR_SUCCESS
            : a.assessmentStatus === 'Failed'
            ? COLOR_DANGER
            : COLOR_GOLD;
        assessRows.push([
          { text: a.visitorName || '—', options: { bold: true, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: a.companyName || '—', options: { fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: `v${a.versionNumber ?? 1}`, options: { align: 'center', fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: `${a.obtainedMarks ?? 0}/${a.maximumMarks ?? 0}`, options: { align: 'center', bold: true, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: `${a.percentage ?? 0}%`, options: { align: 'center', bold: true, color: COLOR_HEADER_MID, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } },
          { text: a.assessmentStatus || 'Completed', options: { align: 'center', bold: true, color: stColor, fill: { color: isAlt ? COLOR_PURPLE_LIGHT : 'FFFFFF' } } }
        ]);
      });
    } else {
      assessRows.push([
        { text: 'No safety assessment submissions in this range.', options: { colspan: 6, align: 'center', color: COLOR_MUTED } }
      ]);
    }

    slide.addTable(assessRows, {
      x: 0.6,
      y: 4.37,
      w: 12.133,
      colW: [2.6, 3.0, 1.2, 1.6, 1.5, 2.233],
      border: { color: COLOR_BORDER, width: 1 },
      fontSize: 9,
      fontFace: 'Arial',
      autoPage: false
    });

    addSlideFooter(slide, slideCursor);
  }

  // ---------------- FINAL SLIDE: Final Summary & Insights ----------------
  {
    slideCursor += 1;
    const slide = pptx.addSlide();
    addSlideHeader(slide, 'Final Summary & Key Safety Insights', 'FINAL SUMMARY');

    const topCompany = companyWiseStats[0];
    const readiness = data.systemReadiness || {};
    const passRatePct =
      assessmentsCompleted > 0
        ? Math.round(((assessmentsPassed + assessmentsCompletedOnly) / assessmentsCompleted) * 100)
        : 0;

    const insightCards = [
      {
        title: '1. Visitor Registration & Volume Summary',
        points: [
          `Total registered visitors in scope (${dateScopeLabel}): ${totalVisitors} (${todaysVisitors} registered today).`,
          `Representing ${quickStats.uniqueCompanies ?? 0} unique visiting organizations across plant and corporate areas.`,
          topCompany
            ? `Highest visiting organization: ${topCompany.company} (${topCompany.visitors} visitors).`
            : 'No organization concentration data recorded for this period.'
        ]
      },
      {
        title: '2. Pass Validity & Gate Readiness',
        points: [
          `Active visitor passes: ${activeVisitors} (${quickStats.activeRatePercent ?? 0}% active rate) | Expired passes: ${expiredVisitors}.`,
          recentlyExpired.length > 0
            ? `${recentlyExpired.length} recently expired visitor passes tracked for gate re-verification.`
            : 'No recently expired passes flagged in the latest window.',
          `QR registration portal status: ${readiness.qrActive ? 'Active & accepting scans' : 'Currently inactive'}.`
        ]
      },
      {
        title: '3. Safety Assessment Compliance & Outcomes',
        points: [
          `Completed assessments: ${assessmentsCompleted} (${quickStats.todaysAssessments ?? 0} completed today) | Pending: ${assessmentsPending}.`,
          `Outcome breakdown — Passed: ${assessmentsPassed}, Failed: ${assessmentsFailed}, Completed: ${assessmentsCompletedOnly}, Pending Key: ${pendingAnswerKeyCount}.`,
          `Average safety assessment score across submissions: ${avgScore}% (${passRatePct}% pass/completed rate).`
        ]
      },
      {
        title: '4. BU / Area Coverage & System Governance',
        points: [
          `Top visited BU / Area: ${quickStats.topBuArea || 'N/A'} (${quickStats.topBuCount || 0} visitors).`,
          `System readiness — Validity Rules: ${readiness.validityConfigured ? 'Configured' : 'Pending'} | Questionnaire: ${readiness.questionnairePublished ? 'Published' : 'Unpublished'} | Declarations: ${readiness.declarationsConfigured ? 'Active' : 'Missing'}.`,
          `Report generated from live MongoDB analytics on ${reportDateTime}.`
        ]
      }
    ];

    insightCards.forEach((card, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cardX = 0.6 + col * 6.2;
      const cardY = 1.22 + row * 2.75;
      const cardW = 5.933;
      const cardH = 2.55;

      slide.addShape(pptx.ShapeType.roundRect, {
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        rectRadius: 0.08,
        fill: { color: COLOR_CARD_BG },
        line: { color: COLOR_PURPLE_BORDER, width: 1.5 }
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: cardX,
        y: cardY,
        w: cardW,
        h: 0.45,
        fill: { color: COLOR_HEADER_BG }
      });

      slide.addText(card.title, {
        x: cardX + 0.25,
        y: cardY + 0.1,
        w: cardW - 0.5,
        h: 0.26,
        fontSize: 11,
        bold: true,
        color: 'FFFFFF',
        fontFace: 'Arial'
      });

      card.points.forEach((pt, pIdx) => {
        slide.addText(`•  ${pt}`, {
          x: cardX + 0.25,
          y: cardY + 0.58 + pIdx * 0.62,
          w: cardW - 0.5,
          h: 0.58,
          fontSize: 9.8,
          color: COLOR_TEXT_DARK,
          lineSpacing: 13.5,
          fontFace: 'Arial'
        });
      });
    });

    addSlideFooter(
      slide,
      slideCursor,
      `Executive Sign-off: ${orgName} · ${appTitle} · Generated on ${reportDateTime}`
    );
  }

  const fileName = `Apollo_Tyres_Visitor_Assessment_Dashboard_${todayIso}.pptx`;
  await pptx.writeFile({ fileName });
  return { ok: true, fileName, slideCount: totalSlides };
}
