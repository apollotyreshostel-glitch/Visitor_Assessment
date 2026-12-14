import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTimeIST, formatDateIST } from './formatters';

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
