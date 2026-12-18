import crypto from 'crypto';
import XLSX from 'xlsx';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { QuestionnaireVersion } from '../models/QuestionnaireVersion.js';
import { AssessmentAttempt } from '../models/AssessmentAttempt.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { HealthDeclaration } from '../models/HealthDeclaration.js';
import { VisitorSignature } from '../models/VisitorSignature.js';
import { Visitor } from '../models/Visitor.js';
import { ImportBatch } from '../models/ImportBatch.js';
import { normalizeIndianMobile } from './visitorPublicController.js';
import { parseKolkataDateTime } from '../utils/dateTime.js';
import { AppError, calculateExpiryDate } from '../utils/validity.js';
import { generateUniqueVisitorId } from '../utils/visitorId.js';
import { recordAuditLog } from '../utils/audit.js';

const TEMPLATE_HEADERS = [
  'Visitor ID',
  'Visitor Name *',
  'Company Name *',
  'Whom to Meet *',
  'BU / Area of Visit *',
  'Mobile Number *',
  'Visit Date (DD/MM/YYYY) *',
  'Visit Time (HH:mm)',
  'Obtained Marks *',
  'Maximum Marks',
  'Total Questions',
  'Assessment Status',
  'Signature *',
  'Health Declaration'
];

const TEMPLATE_COL_WIDTHS = [
  { wch: 20 }, // Visitor ID
  { wch: 24 }, // Visitor Name *
  { wch: 24 }, // Company Name *
  { wch: 22 }, // Whom to Meet *
  { wch: 24 }, // BU / Area of Visit *
  { wch: 18 }, // Mobile Number *
  { wch: 24 }, // Visit Date (DD/MM/YYYY) *
  { wch: 18 }, // Visit Time (HH:mm)
  { wch: 16 }, // Obtained Marks *
  { wch: 16 }, // Maximum Marks
  { wch: 16 }, // Total Questions
  { wch: 20 }, // Assessment Status
  { wch: 24 }, // Signature *
  { wch: 20 } // Health Declaration
];

const ALLOWED_ASSESSMENT_STATUSES = [
  'Completed',
  'Passed',
  'Failed',
  'Pending Answer Key'
];

function isBlank(val) {
  return val === undefined || val === null || String(val).trim() === '';
}

function pickField(row, keys) {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(row, key) && !isBlank(row[key])) {
      return row[key];
    }
  }
  return '';
}

function isCompletelyBlankRow(row) {
  if (!row || typeof row !== 'object') return true;
  return Object.entries(row).every(([key, val]) => {
    if (key.startsWith('__')) return true;
    return isBlank(val);
  });
}

function isValidCalendarDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Parse DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or Excel numeric date serial to YYYY-MM-DD.
 * Returns { valid, dateString, raw }.
 */
export function parseExcelVisitDate(val) {
  if (isBlank(val)) {
    return { valid: false, dateString: '', raw: '' };
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val < 1 || val > 2958465) {
      return { valid: false, dateString: '', raw: String(val) };
    }
    const utcMs = Math.round((val - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    if (Number.isNaN(dt.getTime())) {
      return { valid: false, dateString: '', raw: String(val) };
    }
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return { valid: true, dateString: `${y}-${m}-${d}`, raw: String(val) };
  }

  const s = String(val).trim();
  const dmyMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, dateString: '', raw: s };
    }
    return {
      valid: true,
      dateString: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      raw: s
    };
  }

  const isoMatch = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, dateString: '', raw: s };
    }
    return {
      valid: true,
      dateString: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      raw: s
    };
  }

  return { valid: false, dateString: '', raw: s };
}

/**
 * Parse HH:mm, H:mm, HH:mm:ss, hh:mm AM/PM, or Excel fractional day serial to HH:mm.
 * Empty input defaults to 09:00.
 */
export function parseExcelVisitTime(val) {
  if (isBlank(val)) {
    return { valid: true, timeString: '09:00', defaulted: true, raw: '' };
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    const fraction = val % 1;
    if (fraction < 0 || fraction >= 1) {
      return { valid: false, timeString: '', defaulted: false, raw: String(val) };
    }
    const totalMinutes = Math.round(fraction * 24 * 60) % (24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return { valid: true, timeString: `${hh}:${mm}`, defaulted: false, raw: String(val) };
  }

  const s = String(val).trim();
  const hhmm24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hhmm24) {
    const h = Number(hhmm24[1]);
    const m = Number(hhmm24[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return {
        valid: true,
        timeString: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        defaulted: false,
        raw: s
      };
    }
    return { valid: false, timeString: '', defaulted: false, raw: s };
  }

  const hhmm12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (hhmm12) {
    let h = Number(hhmm12[1]);
    const m = Number(hhmm12[2]);
    const period = hhmm12[3].toUpperCase();
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      if (period === 'AM' && h === 12) h = 0;
      else if (period === 'PM' && h !== 12) h += 12;
      return {
        valid: true,
        timeString: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        defaulted: false,
        raw: s
      };
    }
  }

  return { valid: false, timeString: '', defaulted: false, raw: s };
}

function normalizeStatusInput(raw) {
  if (isBlank(raw)) return '';
  const lower = String(raw).trim().toLowerCase();
  const match = ALLOWED_ASSESSMENT_STATUSES.find((s) => s.toLowerCase() === lower);
  return match || null;
}

async function loadBulkContext() {
  const [settings, questionnaire, existingVisitors] = await Promise.all([
    ApplicationSettings.findOne({ key: 'global' }).lean(),
    Questionnaire.findOne({ key: 'primary_safety_assessment' }).lean(),
    Visitor.find({}, 'visitorId mobileNumber visitDateString expiryDate').lean()
  ]);

  let version = null;
  if (questionnaire?.publishedVersionId) {
    version = await QuestionnaireVersion.findById(questionnaire.publishedVersionId).lean();
  }
  if (!version && questionnaire?._id) {
    version = await QuestionnaireVersion.findOne({ questionnaireId: questionnaire._id })
      .sort({ versionNumber: -1 })
      .lean();
  }

  const defaultTotalQuestions =
    version?.totalActiveQuestions ||
    questionnaire?.questions?.filter((q) => q.isEnabled && q.isConfigured !== false).length ||
    10;

  const defaultMaxMarks =
    version?.totalMarks ||
    questionnaire?.questions
      ?.filter((q) => q.isEnabled && q.isConfigured !== false)
      .reduce((sum, q) => sum + Number(q.marks || 0), 0) ||
    10;

  return {
    settings,
    questionnaire,
    version,
    defaultTotalQuestions,
    defaultMaxMarks,
    existingVisitors
  };
}

function analyzeBulkRows(rawRows, ctx) {
  const {
    settings,
    version,
    defaultTotalQuestions,
    defaultMaxMarks,
    existingVisitors
  } = ctx;

  const nowMs = Date.now();
  const existingVisitorIds = new Set(
    existingVisitors.map((v) => String(v.visitorId || '').trim().toUpperCase()).filter(Boolean)
  );
  const existingMobileDateKeys = new Set(
    existingVisitors
      .map((v) => `${String(v.mobileNumber || '').trim()}::${String(v.visitDateString || '').trim()}`)
      .filter((k) => !k.startsWith('::') && !k.endsWith('::'))
  );
  const existingActiveMobiles = new Map();
  for (const v of existingVisitors) {
    const mob = String(v.mobileNumber || '').trim();
    if (mob && v.expiryDate && new Date(v.expiryDate).getTime() >= nowMs) {
      existingActiveMobiles.set(mob, v.visitorId);
    }
  }

  const seenVisitorIds = new Set();
  const seenMobileDateKeys = new Set();
  const seenActiveMobiles = new Set();

  const nonBlankInput = rawRows
    .map((item, idx) => {
      const source = item?.rawRow && typeof item.rawRow === 'object' ? item.rawRow : item;
      const rowNumber =
        typeof item?.rowNumber === 'number'
          ? item.rowNumber
          : typeof source?.__rowNum__ === 'number'
          ? source.__rowNum__ + 1
          : idx + 2;
      return { source, rowNumber };
    })
    .filter(({ source }) => !isCompletelyBlankRow(source));

  let validCount = 0;
  let failedCount = 0;
  let duplicateCount = 0;

  const analyzedRows = nonBlankInput.map(({ source: r, rowNumber }) => {
    const rawVisitorId = String(
      pickField(r, ['Visitor ID', 'visitorId', 'visitor_id'])
    )
      .trim()
      .toUpperCase();
    const visitorName = String(
      pickField(r, ['Visitor Name *', 'Visitor Name', 'visitorName', 'name'])
    ).trim();
    const companyName = String(
      pickField(r, ['Company Name *', 'Company Name', 'companyName', 'company'])
    ).trim();
    const whomToMeet = String(
      pickField(r, ['Whom to Meet *', 'Whom to Meet', 'whomToMeet', 'host'])
    ).trim();
    const buArea = String(
      pickField(r, ['BU / Area of Visit *', 'BU / Area of Visit', 'BU / Area', 'buArea'])
    ).trim();
    const rawMobile = pickField(r, ['Mobile Number *', 'Mobile Number', 'mobileNumber', 'mobile']);
    const mobileNumber = normalizeIndianMobile(rawMobile);
    const rawVisitDate = pickField(r, [
      'Visit Date (DD/MM/YYYY) *',
      'Visit Date (DD/MM/YYYY)',
      'Visit Date',
      'visitDateString',
      'visitDate'
    ]);
    const rawVisitTime = pickField(r, [
      'Visit Time (HH:mm)',
      'Visit Time',
      'visitTimeString',
      'visitTime'
    ]);
    const rawObtained = pickField(r, [
      'Obtained Marks *',
      'Obtained Marks',
      'obtainedMarks',
      'marks'
    ]);
    const rawMax = pickField(r, ['Maximum Marks', 'Max Marks', 'maximumMarks']);
    const rawTotalQ = pickField(r, [
      'Total Questions',
      'Total Questions Evaluated',
      'Questions Evaluated',
      'totalQuestionsEvaluated'
    ]);
    const rawStatus = pickField(r, ['Assessment Status', 'assessmentStatus', 'status']);
    const signatureText = String(
      pickField(r, ['Signature *', 'Signature', 'signatureText', 'signature'])
    ).trim();
    const rawHealth = String(
      pickField(r, ['Health Declaration', 'healthDeclaration', 'healthAcknowledged'])
    )
      .trim()
      .toLowerCase();

    const validationErrors = [];
    const duplicateErrors = [];
    const missingFields = [];

    // Mandatory field checks
    if (!visitorName) {
      missingFields.push('Visitor Name');
    } else if (visitorName.length < 2) {
      validationErrors.push('Visitor Name must be at least 2 characters.');
    }

    if (!companyName) {
      missingFields.push('Company Name');
    } else if (companyName.length < 2) {
      validationErrors.push('Company Name must be at least 2 characters.');
    }

    if (!whomToMeet) {
      missingFields.push('Whom to Meet');
    } else if (whomToMeet.length < 2) {
      validationErrors.push('Whom to Meet must be at least 2 characters.');
    }

    if (!buArea) {
      missingFields.push('BU / Area of Visit');
    }

    let mobileValid = false;
    if (isBlank(rawMobile)) {
      missingFields.push('Mobile Number');
    } else if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      validationErrors.push(
        `Invalid Mobile Number "${String(rawMobile).trim()}". Expected a 10-digit Indian mobile starting with 6–9.`
      );
    } else {
      mobileValid = true;
    }

    const parsedDate = parseExcelVisitDate(rawVisitDate);
    if (isBlank(rawVisitDate)) {
      missingFields.push('Visit Date');
    } else if (!parsedDate.valid) {
      validationErrors.push(
        `Invalid Visit Date "${parsedDate.raw}". Expected DD/MM/YYYY or YYYY-MM-DD.`
      );
    }

    const parsedTime = parseExcelVisitTime(rawVisitTime);
    if (!parsedTime.valid) {
      validationErrors.push(
        `Invalid Visit Time "${parsedTime.raw}". Expected HH:mm (24-hour format, e.g. 09:30).`
      );
    }

    // Marks & Questions validation
    let maximumMarks = defaultMaxMarks;
    if (!isBlank(rawMax)) {
      const nMax = Number(rawMax);
      if (!Number.isFinite(nMax) || nMax <= 0) {
        validationErrors.push(
          `Invalid Maximum Marks "${String(rawMax).trim()}". Must be a positive number.`
        );
      } else {
        maximumMarks = nMax;
      }
    }

    let obtainedMarks = 0;
    if (isBlank(rawObtained)) {
      missingFields.push('Obtained Marks');
    } else {
      const nObt = Number(rawObtained);
      if (!Number.isFinite(nObt) || nObt < 0) {
        validationErrors.push(
          `Invalid Obtained Marks "${String(rawObtained).trim()}". Must be 0 or greater.`
        );
      } else if (maximumMarks > 0 && nObt > maximumMarks) {
        validationErrors.push(
          `Obtained Marks (${nObt}) cannot exceed Maximum Marks (${maximumMarks}).`
        );
      } else {
        obtainedMarks = nObt;
      }
    }

    let totalQuestionsEvaluated = defaultTotalQuestions;
    if (!isBlank(rawTotalQ)) {
      const nTotalQ = Number(rawTotalQ);
      if (!Number.isInteger(nTotalQ) || nTotalQ < 1) {
        validationErrors.push(
          `Invalid Total Questions "${String(rawTotalQ).trim()}". Must be a positive whole number.`
        );
      } else {
        totalQuestionsEvaluated = nTotalQ;
      }
    }

    const percentage =
      maximumMarks > 0 ? Number(((obtainedMarks / maximumMarks) * 100).toFixed(2)) : 0;

    let assessmentStatus = 'Completed';
    if (!isBlank(rawStatus)) {
      const normalizedStatus = normalizeStatusInput(rawStatus);
      if (!normalizedStatus) {
        validationErrors.push(
          `Invalid Assessment Status "${String(rawStatus).trim()}". Allowed: ${ALLOWED_ASSESSMENT_STATUSES.join(', ')}.`
        );
      } else {
        assessmentStatus = normalizedStatus;
      }
    } else if (
      typeof version?.passPercentage === 'number' &&
      !Number.isNaN(version.passPercentage)
    ) {
      assessmentStatus = percentage >= version.passPercentage ? 'Passed' : 'Failed';
    }

    if (!signatureText) {
      missingFields.push('Signature');
    } else if (signatureText.length < 2 || signatureText.length > 150) {
      validationErrors.push('Signature must be between 2 and 150 characters.');
    }

    if (rawHealth && ['no', 'false', 'declined', 'n'].includes(rawHealth)) {
      validationErrors.push(
        'Health Declaration cannot be "No" / "Declined" for approved entry import.'
      );
    }

    if (missingFields.length > 0) {
      validationErrors.unshift(`Missing mandatory field(s): ${missingFields.join(', ')}.`);
    }

    // Duplicate detection (matching existing Visitor ID or Mobile Number + Visit Date)
    if (rawVisitorId) {
      if (existingVisitorIds.has(rawVisitorId)) {
        duplicateErrors.push(
          `Duplicate Visitor ID "${rawVisitorId}" already exists in MongoDB.`
        );
      } else if (seenVisitorIds.has(rawVisitorId)) {
        duplicateErrors.push(
          `Duplicate Visitor ID "${rawVisitorId}" appears more than once in this Excel file.`
        );
      }
      seenVisitorIds.add(rawVisitorId);
    }

    if (mobileValid && existingActiveMobiles.has(mobileNumber)) {
      duplicateErrors.push(
        `Duplicate record: Mobile "${mobileNumber}" already has an active pass (${existingActiveMobiles.get(mobileNumber)}).`
      );
    }

    if (mobileValid && parsedDate.valid) {
      const mobileDateKey = `${mobileNumber}::${parsedDate.dateString}`;
      if (existingMobileDateKeys.has(mobileDateKey)) {
        duplicateErrors.push(
          `Duplicate record: Mobile "${mobileNumber}" already registered for visit date ${parsedDate.dateString}.`
        );
      } else if (seenMobileDateKeys.has(mobileDateKey)) {
        duplicateErrors.push(
          `Duplicate record in Excel file: Mobile "${mobileNumber}" on ${parsedDate.dateString} appears multiple times.`
        );
      }
      seenMobileDateKeys.add(mobileDateKey);

      if (parsedTime.valid && settings?.validityConfig?.isConfigured) {
        try {
          const rowVisitDt = parseKolkataDateTime(parsedDate.dateString, parsedTime.timeString);
          const rowExpiry = calculateExpiryDate(rowVisitDt, settings.validityConfig);
          if (rowExpiry.getTime() >= nowMs) {
            if (seenActiveMobiles.has(mobileNumber)) {
              duplicateErrors.push(
                `Duplicate record in Excel file: Mobile "${mobileNumber}" appears multiple times with active validity.`
              );
            } else {
              seenActiveMobiles.add(mobileNumber);
            }
          }
        } catch {
          // Date/validity errors are already captured above
        }
      }
    }

    let status = 'VALID';
    let canImport = true;
    const allErrors = [...duplicateErrors, ...validationErrors];

    if (duplicateErrors.length > 0) {
      status = 'DUPLICATE';
      canImport = false;
      duplicateCount += 1;
    } else if (validationErrors.length > 0) {
      status = 'INVALID';
      canImport = false;
      failedCount += 1;
    } else {
      validCount += 1;
    }

    return {
      rowNumber,
      visitorId: rawVisitorId || 'Auto-generated',
      visitorName: visitorName || '—',
      companyName: companyName || '—',
      whomToMeet: whomToMeet || '—',
      buArea: buArea || '—',
      mobileNumber: mobileNumber || String(rawMobile || '').trim() || '—',
      visitDateString: parsedDate.valid ? parsedDate.dateString : parsedDate.raw || '—',
      visitTimeString: parsedTime.valid ? parsedTime.timeString : parsedTime.raw || '—',
      obtainedMarks: isBlank(rawObtained) ? '—' : obtainedMarks,
      maximumMarks,
      totalQuestionsEvaluated,
      percentage,
      assessmentStatus,
      signatureText: signatureText || '—',
      status,
      canImport,
      missingFields,
      errors: allErrors,
      rawRow: r,
      cleanData: canImport
        ? {
            visitorId: rawVisitorId,
            visitorName,
            companyName,
            whomToMeet,
            buArea,
            mobileNumber,
            visitDateString: parsedDate.dateString,
            visitTimeString: parsedTime.timeString,
            obtainedMarks,
            maximumMarks,
            totalQuestionsEvaluated,
            percentage,
            assessmentStatus,
            signatureText
          }
        : null
    };
  });

  return {
    summary: {
      totalRows: nonBlankInput.length,
      validCount,
      failedCount,
      duplicateCount
    },
    rows: analyzedRows
  };
}

export async function downloadBulkAssessmentTemplate(_req, res, next) {
  try {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Data Entry Template
    const templateRows = [
      TEMPLATE_HEADERS,
      ['', '', '', '', '', '', '', '', '', '', '', '', '', '']
    ];
    const wsTemplate = XLSX.utils.aoa_to_sheet(templateRows);
    wsTemplate['!cols'] = TEMPLATE_COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, wsTemplate, 'Visitor Assessment Template');

    // Sheet 2: Guidelines & Field Formats
    const instructions = [
      ['APOLLO TYRES LTD — VISITOR ASSESSMENT BULK DATA UPLOAD GUIDELINES'],
      ['ENTERPRISE VISITOR SAFETY & COMPLIANCE PORTAL'],
      [''],
      ['1. MANDATORY FIELDS (MARKED WITH *):'],
      ['• Visitor Name *: Full name of the visitor (minimum 2 characters).'],
      ['• Company Name *: Employer / contractor / organization name (minimum 2 characters).'],
      ['• Whom to Meet *: Host employee or department contact name (minimum 2 characters).'],
      ['• BU / Area of Visit *: Plant Operations, Manufacturing, Maintenance, Quality Assurance, etc.'],
      ['• Mobile Number *: Valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'],
      ['• Visit Date (DD/MM/YYYY) *: Visit date in DD/MM/YYYY (e.g. 14/12/2026) or YYYY-MM-DD format.'],
      ['• Obtained Marks *: Numeric safety assessment marks obtained (must be >= 0 and <= Maximum Marks).'],
      ['• Signature *: Typed full name serving as visitor signature (2 to 150 characters).'],
      [''],
      ['2. OPTIONAL FIELDS & AUTOMATIC DEFAULTS:'],
      ['• Visitor ID: Leave blank to auto-generate (AT-YYYYMMDD-XXXX). Supplying an existing ID flags a duplicate.'],
      ['• Visit Time (HH:mm): 24-hour format (e.g. 09:30). Defaults to 09:00 if blank.'],
      ['• Maximum Marks: Positive number. Defaults to active questionnaire total marks (e.g. 10) if blank.'],
      ['• Total Questions: Positive integer. Defaults to active questionnaire question count (e.g. 10) if blank.'],
      ['• Assessment Status: Completed, Passed, Failed, or Pending Answer Key. Auto-computed if blank.'],
      ['• Health Declaration: Yes / Acknowledged (defaults to Acknowledged). "No" is rejected for entry import.'],
      [''],
      ['3. VALIDATION & DUPLICATE RULES:'],
      ['• Missing mandatory fields or invalid formats mark the row as INVALID and prevent it from being imported.'],
      ['• Duplicate records matching an existing Visitor ID or the same Mobile Number + Visit Date are flagged as DUPLICATE and skipped.'],
      ['• Visitor Pass Expiry Date is automatically computed on the backend using Super Admin Visitor Validity Settings.']
    ];
    const wsInstructions = XLSX.utils.aoa_to_sheet(instructions);
    wsInstructions['!cols'] = [{ wch: 96 }];
    XLSX.utils.book_append_sheet(wb, wsInstructions, 'Instructions');

    // Sheet 3: Sample Rows
    const sampleRows = [
      TEMPLATE_HEADERS,
      [
        '',
        'Rajesh Kumar',
        'L&T Industrial Services',
        'Arun Verma',
        'Plant Operations',
        '9876543210',
        '14/12/2026',
        '09:30',
        9,
        10,
        10,
        'Completed',
        'Rajesh Kumar',
        'Yes'
      ],
      [
        'AT-20261214-9002',
        'Priya Nair',
        'Siemens India Ltd',
        'Meena Iyer',
        'Engineering & Maintenance',
        '9845012345',
        '14/12/2026',
        '10:15',
        10,
        10,
        10,
        'Passed',
        'Priya Nair',
        'Yes'
      ]
    ];
    const wsSample = XLSX.utils.aoa_to_sheet(sampleRows);
    wsSample['!cols'] = TEMPLATE_COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, wsSample, 'Sample Data (Examples)');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Apollo-Visitor-Assessment-Template.xlsx"'
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function previewBulkAssessments(req, res, next) {
  try {
    const { rows } = req.body || {};
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new AppError(
        'No data rows detected in the uploaded Excel file.',
        400,
        'EMPTY_UPLOAD'
      );
    }
    if (rows.length > 2000) {
      throw new AppError(
        'Maximum 2000 rows are allowed per bulk upload batch.',
        400,
        'BATCH_LIMIT_EXCEEDED'
      );
    }

    const ctx = await loadBulkContext();
    const analysis = analyzeBulkRows(rows, ctx);

    if (analysis.summary.totalRows === 0) {
      throw new AppError(
        'Uploaded Excel sheet contains only empty rows. Please fill in visitor assessment data.',
        400,
        'EMPTY_UPLOAD'
      );
    }

    const validityConfigured = Boolean(ctx.settings?.validityConfig?.isConfigured);
    const questionnaireReady = Boolean(ctx.version);

    res.json({
      success: true,
      data: {
        validityConfigured,
        questionnaireReady,
        configMessage: !validityConfigured
          ? 'Visitor Validity Duration must be configured in Admin Panel before confirming bulk import.'
          : !questionnaireReady
          ? 'No questionnaire version found. Please publish or save the safety questionnaire first.'
          : '',
        summary: analysis.summary,
        rows: analysis.rows
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function executeBulkAssessmentImport(req, res, next) {
  try {
    const { rows, filename = 'visitor-assessment-upload.xlsx' } = req.body || {};
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new AppError(
        'No validated rows provided for bulk import.',
        400,
        'EMPTY_IMPORT'
      );
    }
    if (rows.length > 2000) {
      throw new AppError(
        'Maximum 2000 rows are allowed per bulk import batch.',
        400,
        'BATCH_LIMIT_EXCEEDED'
      );
    }

    const ctx = await loadBulkContext();

    if (!ctx.settings?.validityConfig?.isConfigured) {
      throw new AppError(
        'Visitor validity duration has not been configured by the Super Admin.',
        422,
        'VALIDITY_NOT_CONFIGURED'
      );
    }

    if (!ctx.version) {
      throw new AppError(
        'Safety questionnaire version is not initialized yet. Please save or publish the questionnaire first.',
        422,
        'QUESTIONNAIRE_NOT_INITIALIZED'
      );
    }

    const analysis = analyzeBulkRows(rows, ctx);
    if (analysis.summary.totalRows === 0) {
      throw new AppError('No usable rows found to import.', 400, 'EMPTY_IMPORT');
    }

    const batchId = `IMP-${new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const importedRecords = [];
    const importErrors = [];
    let successfulCount = 0;
    let failedCount = 0;
    let duplicateCount = 0;

    for (const row of analysis.rows) {
      if (!row.canImport || !row.cleanData) {
        const isDuplicate = row.status === 'DUPLICATE';
        if (isDuplicate) duplicateCount += 1;
        else failedCount += 1;

        importErrors.push({
          rowNumber: row.rowNumber,
          visitorName: row.visitorName,
          mobileNumber: row.mobileNumber,
          field: isDuplicate
            ? 'Visitor ID / Mobile + Visit Date'
            : row.missingFields.length > 0
            ? row.missingFields.join(', ')
            : 'Validation',
          originalValue:
            row.visitorId !== 'Auto-generated'
              ? row.visitorId
              : `${row.mobileNumber} (${row.visitDateString})`,
          error: row.errors.join(' | ') || 'Row validation failed.',
          result: isDuplicate ? 'DUPLICATE_SKIPPED' : 'FAILED',
          suggestion: isDuplicate
            ? 'Remove duplicate record or verify Visitor ID / Mobile + Visit Date.'
            : 'Correct missing mandatory fields or invalid formats and re-upload.'
        });
        continue;
      }

      const d = row.cleanData;
      try {
        const liveDup = await Visitor.findOne({
          $or: [
            ...(d.visitorId ? [{ visitorId: d.visitorId }] : []),
            { mobileNumber: d.mobileNumber, visitDateString: d.visitDateString },
            { mobileNumber: d.mobileNumber, expiryDate: { $gte: new Date() } }
          ]
        })
          .select('visitorId')
          .lean();

        if (liveDup) {
          duplicateCount += 1;
          importErrors.push({
            rowNumber: row.rowNumber,
            visitorName: row.visitorName,
            mobileNumber: row.mobileNumber,
            field: 'Duplicate Record',
            originalValue: d.visitorId || d.mobileNumber,
            error: `Duplicate record already exists (${liveDup.visitorId}).`,
            result: 'DUPLICATE_SKIPPED',
            suggestion: 'Remove duplicate record or verify Visitor ID / Mobile + Visit Date.'
          });
          continue;
        }

        const visitDateTime = parseKolkataDateTime(d.visitDateString, d.visitTimeString);
        const expiryDate = calculateExpiryDate(visitDateTime, ctx.settings.validityConfig);

        let visitorId = d.visitorId;
        if (!visitorId) {
          do {
            visitorId = await generateUniqueVisitorId(visitDateTime);
          } while (await Visitor.exists({ visitorId }));
        }

        const correctCount =
          d.maximumMarks > 0
            ? Math.min(
                d.totalQuestionsEvaluated,
                Math.round((d.obtainedMarks / d.maximumMarks) * d.totalQuestionsEvaluated)
              )
            : 0;
        const incorrectCount = Math.max(0, d.totalQuestionsEvaluated - correctCount);

        const attempt = await AssessmentAttempt.create({
          attemptToken: crypto.randomUUID(),
          questionnaireVersionId: ctx.version._id,
          versionNumber: ctx.version.versionNumber,
          visitorName: d.visitorName,
          companyName: d.companyName,
          mobileNumber: d.mobileNumber,
          answers: [],
          submittedAt: visitDateTime,
          isFinalized: true
        });

        const assessmentResult = await AssessmentResult.create({
          attemptId: attempt._id,
          questionnaireVersionId: ctx.version._id,
          versionNumber: ctx.version.versionNumber,
          visitorName: d.visitorName,
          companyName: d.companyName,
          mobileNumber: d.mobileNumber,
          assessmentDate: visitDateTime,
          totalQuestionsEvaluated: d.totalQuestionsEvaluated,
          maximumMarks: d.maximumMarks,
          obtainedMarks: d.obtainedMarks,
          percentage: d.percentage,
          correctCount,
          incorrectCount,
          assessmentStatus: d.assessmentStatus,
          passPercentageApplied: ctx.version.passPercentage ?? null,
          questionBreakdown: []
        });

        const visitor = new Visitor({
          visitorId,
          visitorName: d.visitorName,
          companyName: d.companyName,
          whomToMeet: d.whomToMeet,
          buArea: d.buArea,
          visitDateString: d.visitDateString,
          visitTimeString: d.visitTimeString,
          visitDateTime,
          registrationTimestamp: visitDateTime,
          expiryDate,
          validityConfigSnapshot: {
            durationValue: ctx.settings.validityConfig.durationValue,
            durationUnit: ctx.settings.validityConfig.durationUnit,
            ruleMode: ctx.settings.validityConfig.ruleMode
          },
          mobileNumber: d.mobileNumber,
          assessmentResultId: assessmentResult._id,
          submissionIdempotencyKey: `bulk_${batchId}_row_${row.rowNumber}_${crypto.randomUUID()}`
        });

        const healthDoc = await HealthDeclaration.create({
          visitorIdRef: visitor._id,
          responses: [],
          acknowledged: true,
          acknowledgedAt: visitDateTime
        });

        const signatureDoc = await VisitorSignature.create({
          visitorIdRef: visitor._id,
          signatureText: d.signatureText,
          signedByName: d.visitorName,
          signedAt: visitDateTime
        });

        visitor.healthDeclarationId = healthDoc._id;
        visitor.signatureId = signatureDoc._id;
        await visitor.save();

        assessmentResult.visitorIdRef = visitor._id;
        assessmentResult.visitorCode = visitor.visitorId;
        await assessmentResult.save();

        successfulCount += 1;
        importedRecords.push({
          rowNumber: row.rowNumber,
          visitorId: visitor.visitorId,
          visitorName: visitor.visitorName,
          companyName: visitor.companyName,
          mobileNumber: visitor.mobileNumber,
          visitDateString: visitor.visitDateString,
          obtainedMarks: assessmentResult.obtainedMarks,
          maximumMarks: assessmentResult.maximumMarks,
          percentage: assessmentResult.percentage,
          assessmentStatus: assessmentResult.assessmentStatus,
          status: 'IMPORTED'
        });
      } catch (rowErr) {
        failedCount += 1;
        importErrors.push({
          rowNumber: row.rowNumber,
          visitorName: row.visitorName,
          mobileNumber: row.mobileNumber,
          field: 'Database Write',
          originalValue: d.visitorId || d.mobileNumber,
          error: rowErr.message || 'Failed to save record.',
          result: 'FAILED',
          suggestion: 'Verify Visitor ID uniqueness and record values.'
        });
      }
    }

    const batchStatus =
      successfulCount > 0
        ? importErrors.length > 0
          ? 'PARTIAL'
          : 'COMPLETED'
        : 'FAILED';

    const batch = await ImportBatch.create({
      batchId,
      originalFilename: String(filename || 'visitor-assessment-upload.xlsx').slice(0, 180),
      uploadedBy: req.user._id,
      uploadedByEmail: req.user.email || '',
      uploadedByName: req.user.name || 'Super Admin',
      uploadDate: new Date(),
      totalRows: analysis.summary.totalRows,
      successfulCount,
      failedCount,
      duplicateCount,
      status: batchStatus,
      records: importedRecords,
      errors: importErrors
    });

    await recordAuditLog({
      req,
      action: 'ASSESSMENT_BULK_IMPORT_EXECUTED',
      resource: 'assessments',
      resourceId: batchId,
      details: {
        filename: batch.originalFilename,
        totalRows: batch.totalRows,
        successfulCount,
        failedCount,
        duplicateCount
      }
    });

    res.status(201).json({
      success: true,
      data: {
        batchId,
        batch
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getBulkImportHistory(_req, res, next) {
  try {
    const batches = await ImportBatch.find({})
      .sort({ uploadDate: -1 })
      .limit(50)
      .select(
        'batchId originalFilename uploadedByEmail uploadedByName uploadDate totalRows successfulCount failedCount duplicateCount status errors'
      )
      .lean();

    res.json({
      success: true,
      data: {
        batches: batches.map((b) => ({
          ...b,
          errorCount: Array.isArray(b.errors) ? b.errors.length : 0
        }))
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadBulkImportReport(req, res, next) {
  try {
    const { batchId, type } = req.params;
    if (!['success', 'errors', 'all'].includes(type)) {
      throw new AppError('Invalid report type.', 400, 'INVALID_REPORT_TYPE');
    }

    const batch = await ImportBatch.findOne({ batchId }).lean();
    if (!batch) {
      throw new AppError('Import batch not found.', 404, 'BATCH_NOT_FOUND');
    }

    const wb = XLSX.utils.book_new();

    if (type === 'success' || type === 'all') {
      const successHeaders = [
        'Row #',
        'Visitor ID',
        'Visitor Name',
        'Company Name',
        'Mobile Number',
        'Visit Date',
        'Obtained Marks',
        'Maximum Marks',
        'Percentage (%)',
        'Assessment Status',
        'Import Status'
      ];
      const successRows = [successHeaders];
      (batch.records || []).forEach((r) => {
        successRows.push([
          r.rowNumber,
          r.visitorId,
          r.visitorName,
          r.companyName,
          r.mobileNumber,
          r.visitDateString,
          r.obtainedMarks,
          r.maximumMarks,
          r.percentage,
          r.assessmentStatus,
          r.status
        ]);
      });
      const wsSuccess = XLSX.utils.aoa_to_sheet(successRows);
      wsSuccess['!cols'] = [
        { wch: 10 },
        { wch: 20 },
        { wch: 24 },
        { wch: 24 },
        { wch: 16 },
        { wch: 14 },
        { wch: 16 },
        { wch: 16 },
        { wch: 14 },
        { wch: 18 },
        { wch: 14 }
      ];
      XLSX.utils.book_append_sheet(wb, wsSuccess, 'Imported Records');
    }

    if (type === 'errors' || type === 'all') {
      const errorHeaders = [
        'Row #',
        'Visitor Name',
        'Mobile Number',
        'Field',
        'Original Value',
        'Error Description',
        'Result',
        'Correction Suggestion'
      ];
      const errorRows = [errorHeaders];
      (batch.errors || []).forEach((e) => {
        errorRows.push([
          e.rowNumber,
          e.visitorName || '—',
          e.mobileNumber || '—',
          e.field || '—',
          e.originalValue || '—',
          e.error || '—',
          e.result || 'SKIPPED',
          e.suggestion || '—'
        ]);
      });
      const wsErrors = XLSX.utils.aoa_to_sheet(errorRows);
      wsErrors['!cols'] = [
        { wch: 10 },
        { wch: 24 },
        { wch: 16 },
        { wch: 26 },
        { wch: 22 },
        { wch: 48 },
        { wch: 18 },
        { wch: 44 }
      ];
      XLSX.utils.book_append_sheet(wb, wsErrors, 'Errors & Duplicates');
    }

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${batchId}-${type}-report.xlsx"`
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}
