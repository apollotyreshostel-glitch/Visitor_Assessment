import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTableImport from 'jspdf-autotable';
import { formatDateTimeIST, formatDateIST } from './formatters.js';

const autoTable = typeof autoTableImport === 'function' ? autoTableImport : autoTableImport?.default;

export function exportVisitorReportsExcel(items, filename = 'apollo-visitor-reports.xlsx') {
  const rows = items.map((v) => ({
    'Visitor ID': v.visitorId,
    'Visitor Name': v.visitorName,
    'Company Name': v.companyName,
    'Whom to Meet': v.whomToMeet,
    'BU / Area of Visit': v.buArea,
    'Mobile Number': v.mobileNumber,
    'Registration Date': formatDateTimeIST(v.registrationTimestamp),
    'Visit Date': `${v.visitDateString} ${v.visitTimeString}`,
    'Expiry Date': formatDateTimeIST(v.expiryDate),
    'Validity Status': v.validityStatus
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Visitor Reports');
  XLSX.writeFile(workbook, filename);
}

export function exportVisitorReportsPdf(items, appTitle = 'Apollo Tyres Visitor Assessment') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.setTextColor(59, 15, 99);
  doc.text(`${appTitle} — Visitor Reports`, 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated: ${formatDateTimeIST(new Date())}`, 40, 56);

  autoTable(doc, {
    startY: 70,
    head: [
      [
        'Visitor ID',
        'Visitor Name',
        'Company',
        'Whom to Meet',
        'BU / Area',
        'Mobile',
        'Registered',
        'Visit Date',
        'Expiry Date',
        'Status'
      ]
    ],
    body: items.map((v) => [
      v.visitorId,
      v.visitorName,
      v.companyName,
      v.whomToMeet,
      v.buArea,
      v.mobileNumber,
      formatDateIST(v.registrationTimestamp),
      `${v.visitDateString} ${v.visitTimeString}`,
      formatDateTimeIST(v.expiryDate),
      v.validityStatus
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [59, 15, 99], textColor: 255 }
  });

  doc.save('apollo-visitor-reports.pdf');
}

export function exportAssessmentsExcel(items, filename = 'apollo-assessment-reports.xlsx') {
  const rows = items.map((a) => ({
    'Visitor ID': a.visitorId || '—',
    'Visitor Name': a.visitorName,
    'Company Name': a.companyName,
    'Mobile Number': a.mobileNumber,
    'Assessment Date': formatDateTimeIST(a.assessmentDate),
    'Total Questions Evaluated': a.totalQuestionsEvaluated,
    'Maximum Marks': a.maximumMarks,
    'Obtained Marks': a.obtainedMarks,
    'Percentage (%)': a.percentage,
    'Assessment Status': a.assessmentStatus
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Assessments');
  XLSX.writeFile(workbook, filename);
}

export function exportAssessmentsPdf(items, appTitle = 'Apollo Tyres Visitor Assessment') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.setTextColor(59, 15, 99);
  doc.text(`${appTitle} — Safety Assessment Reports`, 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated: ${formatDateTimeIST(new Date())}`, 40, 56);

  autoTable(doc, {
    startY: 70,
    head: [
      [
        'Visitor ID',
        'Visitor Name',
        'Company',
        'Mobile',
        'Assessment Date',
        'Questions',
        'Max Marks',
        'Obtained',
        'Percentage',
        'Status'
      ]
    ],
    body: items.map((a) => [
      a.visitorId || '—',
      a.visitorName,
      a.companyName,
      a.mobileNumber,
      formatDateTimeIST(a.assessmentDate),
      a.totalQuestionsEvaluated,
      a.maximumMarks,
      a.obtainedMarks,
      `${a.percentage}%`,
      a.assessmentStatus
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [59, 15, 99], textColor: 255 }
  });

  doc.save('apollo-assessment-reports.pdf');
}

export function exportQrCodePdf({ qrDataUrl, registrationUrl, appTitle }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(59, 15, 99);
  doc.rect(0, 0, pageWidth, 90, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(appTitle || 'Apollo Tyres Visitor Assessment', pageWidth / 2, 42, {
    align: 'center'
  });
  doc.setFontSize(11);
  doc.text('Scan QR Code to Complete Visitor Registration & Safety Assessment', pageWidth / 2, 66, {
    align: 'center'
  });

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', (pageWidth - 280) / 2, 130, 280, 280);
  }

  doc.setTextColor(40, 40, 50);
  doc.setFontSize(11);
  doc.text('Official Registration URL:', pageWidth / 2, 445, { align: 'center' });
  doc.setTextColor(59, 15, 99);
  doc.setFontSize(10);
  doc.text(registrationUrl, pageWidth / 2, 465, { align: 'center', maxWidth: 480 });

  doc.setTextColor(110, 110, 120);
  doc.setFontSize(9);
  doc.text(
    'Please scan using your mobile camera and complete all five registration steps prior to entry.',
    pageWidth / 2,
    510,
    { align: 'center' }
  );

  doc.save('apollo-tyres-visitor-qr.pdf');
}

// Public visitor summary acknowledgement PDF (intentionally excludes sensitive health responses)
export function exportVisitorAcknowledgementPdf(summary, appTitle = 'Apollo Tyres Visitor Assessment') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(59, 15, 99);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(appTitle, 40, 38);
  doc.setFontSize(11);
  doc.text('Visitor Safety Registration & Assessment Acknowledgement', 40, 60);

  autoTable(doc, {
    startY: 110,
    head: [['Field', 'Details']],
    body: [
      ['Visitor ID', summary.visitorId],
      ['Visitor Name', summary.visitorName],
      ['Company Name', summary.companyName],
      ['Whom to Meet', summary.whomToMeet],
      ['BU / Area of Visit', summary.buArea],
      ['Mobile Number', summary.mobileNumber],
      ['Visit Date & Time (IST)', `${summary.visitDateString} ${summary.visitTimeString}`],
      ['Submitted At', formatDateTimeIST(summary.registrationTimestamp)],
      ['Valid Until (Expiry)', formatDateTimeIST(summary.expiryDate)],
      ['Validity Status', summary.validityStatus || 'Active'],
      ...(summary.signatureText ? [['Signature', summary.signatureText]] : []),
      [
        'Safety Assessment',
        `${summary.assessment?.obtainedMarks ?? 0} / ${summary.assessment?.maximumMarks ?? 0} (${summary.assessment?.percentage ?? 0}%) — ${summary.assessment?.assessmentStatus || 'Completed'}`
      ]
    ],
    styles: { fontSize: 10, cellPadding: 8 },
    headStyles: { fillColor: [59, 15, 99], textColor: 255 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 180 } }
  });

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(
    'Note: Sensitive health declaration details are protected and omitted from this visitor copy.',
    40,
    doc.lastAutoTable.finalY + 30
  );

  doc.save(`apollo-visitor-pass-${summary.visitorId}.pdf`);
}

export async function loadLogoAsDataUrl(primaryUrl) {
  const candidates = [primaryUrl, '/favicon.png'].filter(Boolean);
  for (const src of candidates) {
    if (String(src).startsWith('data:image/')) {
      return src;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || 64;
            canvas.height = img.naturalHeight || 64;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = reject;
        img.src = src;
      });
      if (dataUrl) return dataUrl;
    } catch {
      // Fall back to next logo candidate
    }
  }
  return null;
}

const PDF_DENSITY_PRESETS = [
  {
    detailFont: 8.6,
    qaFont: 7.8,
    declFont: 8.2,
    padX: 4.5,
    detailPadY: 4.2,
    qaPadY: 3.8,
    declPadY: 3.6,
    gap: 12,
    headerH: 52,
    sectionTitleGap: 12,
    declBoxExtraY: 0
  },
  {
    detailFont: 8.0,
    qaFont: 7.3,
    declFont: 7.7,
    padX: 4.0,
    detailPadY: 3.4,
    qaPadY: 3.0,
    declPadY: 2.9,
    gap: 10,
    headerH: 50,
    sectionTitleGap: 11,
    declBoxExtraY: 0
  },
  {
    detailFont: 7.5,
    qaFont: 6.8,
    declFont: 7.2,
    padX: 3.5,
    detailPadY: 2.8,
    qaPadY: 2.3,
    declPadY: 2.3,
    gap: 8,
    headerH: 48,
    sectionTitleGap: 10,
    declBoxExtraY: 0
  },
  {
    detailFont: 7.0,
    qaFont: 6.4,
    declFont: 6.7,
    padX: 3.0,
    detailPadY: 2.2,
    qaPadY: 1.8,
    declPadY: 1.8,
    gap: 6.5,
    headerH: 46,
    sectionTitleGap: 9.5,
    declBoxExtraY: 0
  },
  {
    detailFont: 6.5,
    qaFont: 6.0,
    declFont: 6.2,
    padX: 2.6,
    detailPadY: 1.7,
    qaPadY: 1.3,
    declPadY: 1.3,
    gap: 5,
    headerH: 44,
    sectionTitleGap: 9,
    declBoxExtraY: 0
  }
];

function drawVisitorReportHeader(doc, record, logoDataUrl, headerH, marginX) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(59, 15, 99); // #3B0F63
  doc.rect(0, 0, pageWidth, headerH, 'F');
  doc.setFillColor(124, 58, 237); // #7C3AED accent strip
  doc.rect(0, headerH - 3, pageWidth, 3, 'F');

  const logoSize = headerH - 16;
  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(marginX, 7, logoSize, logoSize, 4, 4, 'F');
    doc.addImage(logoDataUrl, 'PNG', marginX + 2, 9, logoSize - 4, logoSize - 4);
  }

  const titleX = logoDataUrl ? marginX + logoSize + 10 : marginX;
  doc.setTextColor(221, 214, 254);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('Apollo Tyres Visitor Registration & Safety Assessment', titleX, 19);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('VISITOR SAFETY ASSESSMENT REPORT', titleX, 35);

  const statusText = String(record.assessmentStatus || 'Completed').toUpperCase();
  const isPass = record.assessmentStatus === 'Passed' || record.assessmentStatus === 'Completed';
  const isFail = record.assessmentStatus === 'Failed';
  doc.setFillColor(
    isPass ? 29 : isFail ? 200 : 180,
    isPass ? 138 : isFail ? 46 : 110,
    isPass ? 94 : isFail ? 64 : 15
  );
  doc.roundedRect(pageWidth - marginX - 112, (headerH - 24) / 2, 112, 22, 4, 4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.2);
  doc.text(statusText, pageWidth - marginX - 56, (headerH - 24) / 2 + 14.5, {
    align: 'center'
  });
}

function drawVisitorReportFooter(doc, record, pageNumber, totalPages, marginX) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const footerTopY = pageHeight - 46; // 795.89 pt

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.line(marginX, footerTopY, pageWidth - marginX, footerTopY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Visitor ID: ${record.visitorId}   |   Assessed: ${formatDateTimeIST(record.assessmentDate)}`,
    marginX,
    footerTopY + 12
  );
  doc.text(`Page ${pageNumber} of ${totalPages}`, pageWidth - marginX, footerTopY + 12, {
    align: 'right'
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Physical Verification / Filing Sign: ____________________________    Checked By: _______________________    Date: ____________',
    marginX,
    footerTopY + 28
  );
}

function drawVisitorAssessmentSection(
  doc,
  record,
  logoDataUrl,
  preset,
  { allowPageBreak = false, onPageCreated = null } = {}
) {
  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt
  const marginX = 22;
  const contentW = pageWidth - marginX * 2; // 551.28 pt
  const footerTopY = pageHeight - 46; // 795.89 pt
  const maxBodyBottomY = footerTopY - 8; // 787.89 pt
  const headerH = preset.headerH;

  const startPage = doc.getNumberOfPages();
  let lastPaintedPage = startPage;
  drawVisitorReportHeader(doc, record, logoDataUrl, headerH, marginX);
  if (onPageCreated) onPageCreated(startPage, record);

  const ensureHeaderOnContinuation = () => {
    const currentPage = doc.getNumberOfPages();
    if (currentPage > lastPaintedPage) {
      lastPaintedPage = currentPage;
      drawVisitorReportHeader(doc, record, logoDataUrl, headerH, marginX);
      if (onPageCreated) onPageCreated(currentPage, record);
    }
  };

  let cursorY = headerH + preset.gap;

  // B. VISITOR DETAILS SECTION
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('1. VISITOR REGISTRATION & ASSESSMENT DETAILS', marginX, cursorY + 7);
  cursorY += preset.sectionTitleGap;

  const scoreText = `${record.obtainedMarks ?? 0} / ${record.maximumMarks ?? 0} (${record.percentage ?? 0}%)`;
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: headerH + 10, bottom: 54 },
    theme: 'grid',
    pageBreak: allowPageBreak ? 'auto' : 'avoid',
    rowPageBreak: 'avoid',
    styles: {
      fontSize: preset.detailFont,
      cellPadding: { top: preset.detailPadY, bottom: preset.detailPadY, left: preset.padX, right: preset.padX },
      lineColor: [224, 217, 239],
      lineWidth: 0.5,
      textColor: [30, 41, 59],
      overflow: 'linebreak'
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [246, 244, 254], textColor: [59, 15, 99], cellWidth: 96 },
      1: { cellWidth: 180.64 },
      2: { fontStyle: 'bold', fillColor: [246, 244, 254], textColor: [59, 15, 99], cellWidth: 104 },
      3: { cellWidth: 170.64 }
    },
    body: [
      ['Visitor ID', record.visitorId || '—', 'Visitor Name', record.visitorName || '—'],
      ['Company Name', record.companyName || '—', 'Whom to Meet', record.whomToMeet || '—'],
      ['BU / Area of Visit', record.buArea || '—', 'Mobile Number', record.mobileNumber || '—'],
      [
        'Registration Date',
        formatDateTimeIST(record.registrationTimestamp),
        'Assessment Date & Time',
        formatDateTimeIST(record.assessmentDate)
      ],
      ['Assessment Score', scoreText, 'Assessment Result', record.assessmentStatus || 'Completed']
    ],
    didDrawPage: ensureHeaderOnContinuation
  });

  cursorY = doc.lastAutoTable.finalY + preset.gap;

  // C. ASSESSMENT QUESTIONS & ANSWERS SECTION
  if (allowPageBreak && cursorY + 42 > maxBodyBottomY) {
    doc.addPage('a4', 'portrait');
    ensureHeaderOnContinuation();
    cursorY = headerH + preset.gap;
  }

  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('2. ASSESSMENT QUESTIONS & SUBMITTED ANSWERS', marginX, cursorY + 7);
  cursorY += preset.sectionTitleGap;

  const qaRows =
    record.questions && record.questions.length > 0
      ? record.questions.map((q, idx) => {
          const optionLines = (q.options || [])
            .map((opt, oIdx) => `${String.fromCharCode(65 + oIdx)}) ${opt.text}`)
            .join('   ');
          const questionCell = optionLines ? `${q.prompt}\nOptions: ${optionLines}` : q.prompt;
          const visitorAns =
            q.selectedAnswers && q.selectedAnswers.length > 0
              ? q.selectedAnswers.join('; ')
              : 'Not Answered';
          const correctAns =
            q.correctAnswers && q.correctAnswers.length > 0
              ? q.correctAnswers.join('; ')
              : 'Pending Key';
          const qStatus =
            q.isCorrect === true
              ? 'Correct'
              : q.isCorrect === false
              ? 'Incorrect'
              : 'Recorded';

          return [String(q.questionNumber ?? idx + 1), questionCell, visitorAns, correctAns, qStatus];
        })
      : [
          [
            '—',
            'Bulk-imported assessment record (question-level breakdown was not captured for this Excel import).',
            '—',
            '—',
            record.assessmentStatus || 'Completed'
          ]
        ];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: headerH + 10, bottom: 54 },
    theme: 'grid',
    pageBreak: allowPageBreak ? 'auto' : 'avoid',
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    head: [['#', 'Question & Available Options', 'Visitor Answer', 'Correct Answer', 'Status']],
    body: qaRows,
    headStyles: {
      fillColor: [59, 15, 99],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: preset.qaFont,
      cellPadding: { top: preset.qaPadY, bottom: preset.qaPadY, left: preset.padX, right: preset.padX }
    },
    styles: {
      fontSize: preset.qaFont,
      cellPadding: { top: preset.qaPadY, bottom: preset.qaPadY, left: preset.padX, right: preset.padX },
      lineColor: [224, 217, 239],
      lineWidth: 0.45,
      textColor: [30, 41, 59],
      valign: 'top',
      overflow: 'linebreak'
    },
    alternateRowStyles: {
      fillColor: [251, 250, 253]
    },
    columnStyles: {
      0: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      1: { cellWidth: 261.28 },
      2: { cellWidth: 106 },
      3: { cellWidth: 106 },
      4: { halign: 'center', fontStyle: 'bold', cellWidth: 56 }
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 4) {
        const val = String(hookData.cell.raw || '');
        if (val === 'Correct') {
          hookData.cell.styles.textColor = [29, 138, 94];
          hookData.cell.styles.fillColor = [236, 253, 245];
        } else if (val === 'Incorrect') {
          hookData.cell.styles.textColor = [185, 28, 28];
          hookData.cell.styles.fillColor = [254, 242, 242];
        }
      }
    },
    didDrawPage: ensureHeaderOnContinuation
  });

  cursorY = doc.lastAutoTable.finalY + preset.gap;

  // D. SAFETY DECLARATION SECTION (7 declaration Q&A + full unshortened acknowledgement text)
  const decl = record.safetyDeclaration || {};
  const declResponses = Array.isArray(decl.responses) ? decl.responses : [];
  const declFullText = String(decl.text || '');

  if (allowPageBreak && cursorY + 48 > maxBodyBottomY) {
    doc.addPage('a4', 'portrait');
    ensureHeaderOnContinuation();
    cursorY = headerH + preset.gap;
  }

  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.text('3. HEALTH & SAFETY DECLARATION RESPONSES & ACKNOWLEDGEMENT', marginX, cursorY + 7);
  cursorY += preset.sectionTitleGap;

  if (declResponses.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: headerH + 10, bottom: 54 },
      theme: 'grid',
      pageBreak: allowPageBreak ? 'auto' : 'avoid',
      rowPageBreak: 'avoid',
      showHead: 'everyPage',
      head: [['#', 'Safety Declaration Statement', 'Selected Answer']],
      body: declResponses.map((item, dIdx) => [
        String(dIdx + 1),
        item.statement || '—',
        item.answer || '—'
      ]),
      headStyles: {
        fillColor: [59, 15, 99],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: preset.declFont,
        cellPadding: { top: preset.declPadY, bottom: preset.declPadY, left: preset.padX, right: preset.padX }
      },
      styles: {
        fontSize: preset.declFont,
        cellPadding: { top: preset.declPadY, bottom: preset.declPadY, left: preset.padX, right: preset.padX },
        lineColor: [224, 217, 239],
        lineWidth: 0.45,
        textColor: [30, 41, 59],
        valign: 'middle',
        overflow: 'linebreak'
      },
      alternateRowStyles: {
        fillColor: [251, 250, 253]
      },
      columnStyles: {
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
        1: { cellWidth: 455.28 },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 74 }
      },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 2) {
          const ans = String(hookData.cell.raw || '');
          if (ans === 'Yes') {
            hookData.cell.styles.textColor = [29, 138, 94];
            hookData.cell.styles.fillColor = [236, 253, 245];
          } else if (ans === 'No') {
            hookData.cell.styles.textColor = [91, 33, 182];
            hookData.cell.styles.fillColor = [246, 244, 254];
          }
        }
      },
      didDrawPage: ensureHeaderOnContinuation
    });
    cursorY = doc.lastAutoTable.finalY + preset.gap;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(preset.declFont);
  const declTextLines = doc.splitTextToSize(declFullText, contentW - 18);
  const lineH = preset.declFont * 1.28;
  const extraDeclBoxY = preset.declBoxExtraY || 0;
  const declBoxH = 16 + declTextLines.length * lineH + 28 + extraDeclBoxY;

  if (allowPageBreak && cursorY + declBoxH > maxBodyBottomY) {
    doc.addPage('a4', 'portrait');
    ensureHeaderOnContinuation();
    cursorY = headerH + preset.gap;
  }

  doc.setFillColor(246, 244, 254);
  doc.setDrawColor(205, 194, 232);
  doc.roundedRect(marginX, cursorY, contentW, declBoxH, 4, 4, 'FD');

  const topTextPad = 12 + extraDeclBoxY * 0.35;
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(preset.declFont);
  doc.text(declTextLines, marginX + 9, cursorY + topTextPad);

  const metaY1 = cursorY + topTextPad + declTextLines.length * lineH + 5 + extraDeclBoxY * 0.3;
  const metaY2 = metaY1 + preset.declFont * 1.45;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(preset.declFont);
  doc.setTextColor(decl.accepted ? 29 : 185, decl.accepted ? 138 : 28, decl.accepted ? 94 : 28);
  doc.text(`Declaration Status: ${decl.status || 'Accepted'}`, marginX + 9, metaY1);

  doc.setTextColor(71, 85, 105);
  doc.text(
    `Accepted Date & Time: ${formatDateTimeIST(decl.acceptedAt)}`,
    pageWidth - marginX - 9,
    metaY1,
    { align: 'right' }
  );
  doc.setTextColor(59, 15, 99);
  doc.text(
    `Recorded Visitor Signature / Name: ${decl.signatureText || record.visitorName || '—'}`,
    marginX + 9,
    metaY2
  );

  const finalBodyBottomY = cursorY + declBoxH;
  const addedExtraPages = doc.getNumberOfPages() > startPage;
  return {
    fitsOnePage: !addedExtraPages && finalBodyBottomY <= maxBodyBottomY,
    finalBodyBottomY,
    maxBodyBottomY
  };
}

function buildBalancedPreset(basePreset, record, logoDataUrl, remainingSlack) {
  if (remainingSlack <= 10) return basePreset;

  const qaCount = Math.max(1, (record.questions || []).length) + 1;
  const declCount =
    Array.isArray(record.safetyDeclaration?.responses) && record.safetyDeclaration.responses.length > 0
      ? record.safetyDeclaration.responses.length + 1
      : 0;

  // Keep a small clean breathing margin above the footer line
  const usableSlack = Math.max(0, remainingSlack - 8);
  const gapCount = declCount > 0 ? 4 : 3;

  const candidates = [1.0, 0.72, 0.45].map((scale) => {
    const s = usableSlack * scale;
    const extraGap = Math.min(8, (s * 0.24) / gapCount);
    const extraDetailPadY = Math.min(5.5, (s * 0.20) / 10);
    const extraQaPadY = Math.min(5.0, (s * 0.34) / (qaCount * 2));
    const extraDeclPadY = declCount > 0 ? Math.min(4.2, (s * 0.14) / (declCount * 2)) : 0;
    const extraDeclBoxY = Math.min(12, s * 0.10);

    return {
      ...basePreset,
      gap: basePreset.gap + extraGap,
      detailPadY: basePreset.detailPadY + extraDetailPadY,
      qaPadY: basePreset.qaPadY + extraQaPadY,
      declPadY: basePreset.declPadY + extraDeclPadY,
      declBoxExtraY: extraDeclBoxY
    };
  });

  for (const candidate of candidates) {
    const scratchDoc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const check = drawVisitorAssessmentSection(scratchDoc, record, logoDataUrl, candidate, {
      allowPageBreak: false
    });
    if (check.fitsOnePage) {
      return candidate;
    }
  }

  return basePreset;
}

function selectBestLayoutForVisitor(record, logoDataUrl) {
  for (const preset of PDF_DENSITY_PRESETS) {
    const scratchDoc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const result = drawVisitorAssessmentSection(scratchDoc, record, logoDataUrl, preset, {
      allowPageBreak: false
    });
    if (result.fitsOnePage) {
      const remainingSlack = result.maxBodyBottomY - result.finalBodyBottomY;
      return {
        preset: buildBalancedPreset(preset, record, logoDataUrl, remainingSlack),
        allowPageBreak: false
      };
    }
  }
  // Content genuinely exceeds one A4 page at readable font size; paginate cleanly with repeated header
  return {
    preset: PDF_DENSITY_PRESETS[2],
    allowPageBreak: true
  };
}

export async function generateDetailedVisitorAssessmentsPdf({
  records = [],
  logoUrl = '',
  fromDate = '',
  toDate = '',
  filename: customFilename = ''
}) {
  if (!records || records.length === 0) {
    throw new Error('No completed visitor assessments available for PDF generation.');
  }

  const resolvedLogo = await loadLogoAsDataUrl(logoUrl);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageOwners = new Map();
  const marginX = 22;

  records.forEach((record, idx) => {
    if (idx > 0) {
      doc.addPage('a4', 'portrait');
    }
    const { preset, allowPageBreak } = selectBestLayoutForVisitor(record, resolvedLogo);
    drawVisitorAssessmentSection(doc, record, resolvedLogo, preset, {
      allowPageBreak,
      onPageCreated: (pageNum, ownerRecord) => {
        pageOwners.set(pageNum, ownerRecord);
      }
    });
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const owner = pageOwners.get(p) || records[Math.min(p - 1, records.length - 1)];
    drawVisitorReportFooter(doc, owner, p, totalPages, marginX);
  }

  const blob = doc.output('blob');
  const filename =
    customFilename || `apollo-visitor-safety-assessments-${fromDate}-to-${toDate}.pdf`;
  return {
    doc,
    blob,
    filename,
    pageCount: totalPages
  };
}

export function triggerPdfBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printPdfBlob(blob) {
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;
  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        URL.revokeObjectURL(url);
      }, 60000);
    }, 150);
  };
  document.body.appendChild(iframe);
}
