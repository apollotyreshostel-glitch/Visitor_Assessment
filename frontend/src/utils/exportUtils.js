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

async function loadLogoAsDataUrl(primaryUrl) {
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
  { detailFont: 7.4, qaFont: 6.7, declFont: 6.9, cellPad: 2.3, gap: 6, headerH: 48, sectionTitleGap: 10 },
  { detailFont: 6.9, qaFont: 6.2, declFont: 6.4, cellPad: 1.8, gap: 5, headerH: 46, sectionTitleGap: 9 },
  { detailFont: 6.3, qaFont: 5.7, declFont: 5.9, cellPad: 1.4, gap: 4, headerH: 44, sectionTitleGap: 8 },
  { detailFont: 5.8, qaFont: 5.2, declFont: 5.5, cellPad: 1.0, gap: 3, headerH: 42, sectionTitleGap: 7.5 },
  { detailFont: 5.2, qaFont: 4.7, declFont: 5.0, cellPad: 0.8, gap: 2.2, headerH: 40, sectionTitleGap: 7 }
];

function drawVisitorAssessmentPage(doc, record, pageIdx, totalPages, logoDataUrl, preset) {
  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt
  const marginX = 26;
  const contentW = pageWidth - marginX * 2; // 543.28 pt
  const footerTopY = pageHeight - 50; // 791.89 pt (reserved for Section E)
  const maxBodyBottomY = footerTopY - 8; // 783.89 pt

  const startPages = doc.getNumberOfPages();

  // A. HEADER BAND (Apollo Tyres purple palette)
  const headerH = preset.headerH;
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
  doc.setFontSize(7.5);
  doc.text('Apollo Tyres Visitor Registration & Safety Assessment', titleX, 18);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('VISITOR SAFETY ASSESSMENT REPORT', titleX, 33);

  // Result pill on top-right
  const statusText = String(record.assessmentStatus || 'Completed').toUpperCase();
  const isPass = record.assessmentStatus === 'Passed' || record.assessmentStatus === 'Completed';
  const isFail = record.assessmentStatus === 'Failed';
  doc.setFillColor(isPass ? 29 : isFail ? 200 : 180, isPass ? 138 : isFail ? 46 : 110, isPass ? 94 : isFail ? 64 : 15);
  doc.roundedRect(pageWidth - marginX - 110, 12, 110, 22, 4, 4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(statusText, pageWidth - marginX - 55, 26, { align: 'center' });

  let cursorY = headerH + preset.gap;

  // B. VISITOR DETAILS SECTION
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('1. VISITOR REGISTRATION & ASSESSMENT DETAILS', marginX, cursorY + 7);
  cursorY += 11;

  const scoreText = `${record.obtainedMarks ?? 0} / ${record.maximumMarks ?? 0} (${record.percentage ?? 0}%)`;
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 56 },
    theme: 'grid',
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    styles: {
      fontSize: preset.detailFont,
      cellPadding: preset.cellPad,
      lineColor: [224, 217, 239],
      lineWidth: 0.5,
      textColor: [30, 41, 59],
      overflow: 'linebreak'
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [246, 244, 254], textColor: [59, 15, 99], cellWidth: 94 },
      1: { cellWidth: 177.6 },
      2: { fontStyle: 'bold', fillColor: [246, 244, 254], textColor: [59, 15, 99], cellWidth: 102 },
      3: { cellWidth: 169.6 }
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
    ]
  });

  cursorY = doc.lastAutoTable.finalY + preset.gap;

  // C. ASSESSMENT QUESTIONS & ANSWERS SECTION
  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('2. ASSESSMENT QUESTIONS & SUBMITTED ANSWERS', marginX, cursorY + 7);
  cursorY += 11;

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
    margin: { left: marginX, right: marginX, bottom: 56 },
    theme: 'grid',
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    head: [['#', 'Question & Available Options', 'Visitor Answer', 'Correct Answer', 'Status']],
    body: qaRows,
    headStyles: {
      fillColor: [59, 15, 99],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: preset.qaFont,
      cellPadding: preset.cellPad
    },
    styles: {
      fontSize: preset.qaFont,
      cellPadding: preset.cellPad,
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
      0: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
      1: { cellWidth: 259.28 },
      2: { cellWidth: 105 },
      3: { cellWidth: 105 },
      4: { halign: 'center', fontStyle: 'bold', cellWidth: 54 }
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
    }
  });

  cursorY = doc.lastAutoTable.finalY + preset.gap;

  // D. SAFETY DECLARATION SECTION (7 declaration Q&A + full unshortened acknowledgement text)
  const decl = record.safetyDeclaration || {};
  const declResponses = Array.isArray(decl.responses) ? decl.responses : [];
  const declFullText = String(decl.text || '');

  doc.setTextColor(59, 15, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.text('3. HEALTH & SAFETY DECLARATION RESPONSES & ACKNOWLEDGEMENT', marginX, cursorY + 7);
  cursorY += preset.sectionTitleGap || 10;

  if (declResponses.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 56 },
      theme: 'grid',
      pageBreak: 'avoid',
      rowPageBreak: 'avoid',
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
        cellPadding: preset.cellPad
      },
      styles: {
        fontSize: preset.declFont,
        cellPadding: preset.cellPad,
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
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
        1: { cellWidth: 451.28 },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 72 }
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
      }
    });
    cursorY = doc.lastAutoTable.finalY + preset.gap;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(preset.declFont);
  const declTextLines = doc.splitTextToSize(declFullText, contentW - 16);
  const lineH = preset.declFont * 1.25;
  const declBoxH = 14 + declTextLines.length * lineH + 26;

  doc.setFillColor(246, 244, 254);
  doc.setDrawColor(205, 194, 232);
  doc.roundedRect(marginX, cursorY, contentW, declBoxH, 4, 4, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(preset.declFont);
  doc.text(declTextLines, marginX + 8, cursorY + 11);

  const metaY1 = cursorY + 12 + declTextLines.length * lineH + 4;
  const metaY2 = metaY1 + preset.declFont * 1.35;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(preset.declFont);
  doc.setTextColor(decl.accepted ? 29 : 185, decl.accepted ? 138 : 28, decl.accepted ? 94 : 28);
  doc.text(`Declaration Status: ${decl.status || 'Accepted'}`, marginX + 8, metaY1);

  doc.setTextColor(71, 85, 105);
  doc.text(
    `Accepted Date & Time: ${formatDateTimeIST(decl.acceptedAt)}`,
    pageWidth - marginX - 8,
    metaY1,
    { align: 'right' }
  );
  doc.setTextColor(59, 15, 99);
  doc.text(
    `Recorded Visitor Signature / Name: ${decl.signatureText || record.visitorName || '—'}`,
    marginX + 8,
    metaY2
  );

  const finalBodyBottomY = cursorY + declBoxH;

  // E. FOOTER (Fixed at bottom of A4 page for physical filing & verification)
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.line(marginX, footerTopY, pageWidth - marginX, footerTopY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Visitor ID: ${record.visitorId}   |   Assessed: ${formatDateTimeIST(record.assessmentDate)}`,
    marginX,
    footerTopY + 12
  );
  doc.text(`Page ${pageIdx + 1} of ${totalPages}`, pageWidth - marginX, footerTopY + 12, {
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

  const addedExtraPages = doc.getNumberOfPages() > startPages;
  return {
    fitsOnePage: !addedExtraPages && finalBodyBottomY <= maxBodyBottomY,
    finalBodyBottomY
  };
}

function selectBestDensityPreset(record, pageIdx, totalPages, logoDataUrl) {
  for (const preset of PDF_DENSITY_PRESETS) {
    const scratchDoc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const result = drawVisitorAssessmentPage(
      scratchDoc,
      record,
      pageIdx,
      totalPages,
      logoDataUrl,
      preset
    );
    if (result.fitsOnePage) {
      return preset;
    }
  }
  return PDF_DENSITY_PRESETS[PDF_DENSITY_PRESETS.length - 1];
}

export async function generateDetailedVisitorAssessmentsPdf({
  records = [],
  logoUrl = '',
  fromDate = '',
  toDate = ''
}) {
  if (!records || records.length === 0) {
    throw new Error('No completed visitor assessments available for PDF generation.');
  }

  const resolvedLogo = await loadLogoAsDataUrl(logoUrl);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const totalPages = records.length;

  records.forEach((record, idx) => {
    if (idx > 0) {
      doc.addPage('a4', 'portrait');
    }
    const preset = selectBestDensityPreset(record, idx, totalPages, resolvedLogo);
    drawVisitorAssessmentPage(doc, record, idx, totalPages, resolvedLogo, preset);
  });

  const blob = doc.output('blob');
  const filename = `apollo-visitor-safety-assessments-${fromDate}-to-${toDate}.pdf`;
  return {
    doc,
    blob,
    filename,
    pageCount: doc.getNumberOfPages()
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
