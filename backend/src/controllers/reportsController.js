import { Visitor } from '../models/Visitor.js';
import { HealthDeclaration } from '../models/HealthDeclaration.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { computeValidityStatus, AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getVisitorReports(req, res, next) {
  try {
    const {
      search = '',
      company = '',
      buArea = '',
      regStartDate = '',
      regEndDate = '',
      expStartDate = '',
      expEndDate = '',
      validityStatus = '',
      sortBy = 'registrationTimestamp',
      sortOrder = 'desc',
      page = '1',
      limit = '15',
      exportAll = 'false'
    } = req.query;

    const isExport = exportAll === 'true';
    if (
      isExport &&
      req.user.roleType !== 'super_admin' &&
      !req.userPermissions.includes('export_reports')
    ) {
      throw new AppError(
        'Access denied. Missing required permission: export_reports',
        403,
        'FORBIDDEN'
      );
    }

    const now = new Date();
    const filter = {};

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { visitorId: regex },
        { visitorName: regex },
        { companyName: regex },
        { mobileNumber: regex }
      ];
    }

    if (company.trim()) {
      filter.companyName = company.trim();
    }

    if (buArea.trim()) {
      filter.buArea = buArea.trim();
    }

    if (regStartDate || regEndDate) {
      filter.registrationTimestamp = {};
      if (regStartDate) {
        filter.registrationTimestamp.$gte = new Date(`${regStartDate}T00:00:00+05:30`);
      }
      if (regEndDate) {
        filter.registrationTimestamp.$lte = new Date(`${regEndDate}T23:59:59.999+05:30`);
      }
    }

    if (expStartDate || expEndDate || validityStatus === 'Active' || validityStatus === 'Expired') {
      filter.expiryDate = {};
      if (expStartDate) {
        filter.expiryDate.$gte = new Date(`${expStartDate}T00:00:00+05:30`);
      }
      if (expEndDate) {
        filter.expiryDate.$lte = new Date(`${expEndDate}T23:59:59.999+05:30`);
      }
      if (validityStatus === 'Active') {
        filter.expiryDate.$gte =
          filter.expiryDate.$gte && filter.expiryDate.$gte > now
            ? filter.expiryDate.$gte
            : now;
      } else if (validityStatus === 'Expired') {
        filter.expiryDate.$lt =
          filter.expiryDate.$lt && filter.expiryDate.$lt < now
            ? filter.expiryDate.$lt
            : now;
      }
    }

    const allowedSortFields = new Set([
      'visitorId',
      'visitorName',
      'companyName',
      'whomToMeet',
      'buArea',
      'mobileNumber',
      'registrationTimestamp',
      'visitDateTime',
      'expiryDate'
    ]);
    const safeSortBy = allowedSortFields.has(sortBy) ? sortBy : 'registrationTimestamp';
    const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = isExport ? 5000 : Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = isExport ? 0 : (pageNum - 1) * limitNum;

    const [total, rows, distinctCompanies, distinctBuAreas, settings] = await Promise.all([
      Visitor.countDocuments(filter),
      Visitor.find(filter)
        .sort({ [safeSortBy]: safeSortOrder })
        .skip(skip)
        .limit(limitNum)
        .populate(
          'assessmentResultId',
          'obtainedMarks maximumMarks percentage assessmentStatus'
        )
        .populate('signatureId', 'signatureText signedAt')
        .lean(),
      Visitor.distinct('companyName'),
      Visitor.distinct('buArea'),
      ApplicationSettings.findOne({ key: 'global' }).lean()
    ]);

    const items = rows.map((v) => ({
      id: v._id,
      visitorId: v.visitorId,
      visitorName: v.visitorName,
      companyName: v.companyName,
      whomToMeet: v.whomToMeet,
      buArea: v.buArea,
      mobileNumber: v.mobileNumber,
      visitDateString: v.visitDateString,
      visitTimeString: v.visitTimeString,
      visitDateTime: v.visitDateTime,
      registrationTimestamp: v.registrationTimestamp,
      expiryDate: v.expiryDate,
      validityStatus: computeValidityStatus(v.expiryDate, now),
      validityConfigSnapshot: v.validityConfigSnapshot,
      signatureText: v.signatureId?.signatureText || '',
      assessment: v.assessmentResultId
        ? {
            id: v.assessmentResultId._id,
            obtainedMarks: v.assessmentResultId.obtainedMarks,
            maximumMarks: v.assessmentResultId.maximumMarks,
            percentage: v.assessmentResultId.percentage,
            status: v.assessmentResultId.assessmentStatus
          }
        : null
    }));

    const mergedBuAreas = Array.from(
      new Set([...(settings?.content?.buAreas || []), ...distinctBuAreas])
    ).sort();

    if (isExport) {
      await recordAuditLog({
        req,
        action: 'REPORTS_EXPORTED',
        resource: 'reports',
        details: { count: items.length, filters: { search, company, buArea, validityStatus } }
      });
    }

    res.json({
      success: true,
      data: {
        items,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1
        },
        filters: {
          companies: distinctCompanies.sort(),
          buAreas: mergedBuAreas
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getVisitorReportDetail(req, res, next) {
  try {
    const visitor = await Visitor.findById(req.params.id)
      .populate(
        'assessmentResultId',
        'versionNumber assessmentDate totalQuestionsEvaluated maximumMarks obtainedMarks percentage correctCount incorrectCount assessmentStatus'
      )
      .populate('signatureId', 'signatureText signatureDataUrl signedByName signedAt')
      .populate('healthDeclarationId', 'acknowledged acknowledgedAt')
      .lean();

    if (!visitor) {
      throw new AppError('Visitor record not found.', 404, 'VISITOR_NOT_FOUND');
    }

    const now = new Date();
    res.json({
      success: true,
      data: {
        id: visitor._id,
        visitorId: visitor.visitorId,
        visitorName: visitor.visitorName,
        companyName: visitor.companyName,
        whomToMeet: visitor.whomToMeet,
        buArea: visitor.buArea,
        mobileNumber: visitor.mobileNumber,
        visitDateString: visitor.visitDateString,
        visitTimeString: visitor.visitTimeString,
        visitDateTime: visitor.visitDateTime,
        registrationTimestamp: visitor.registrationTimestamp,
        expiryDate: visitor.expiryDate,
        validityStatus: computeValidityStatus(visitor.expiryDate, now),
        validityConfigSnapshot: visitor.validityConfigSnapshot,
        assessment: visitor.assessmentResultId || null,
        signature: visitor.signatureId || null,
        healthDeclarationSummary: visitor.healthDeclarationId
          ? {
              acknowledged: visitor.healthDeclarationId.acknowledged,
              acknowledgedAt: visitor.healthDeclarationId.acknowledgedAt
            }
          : null
      }
    });
  } catch (err) {
    next(err);
  }
}

// Restricted endpoint for sensitive health declaration responses (Super Admin only)
export async function getVisitorHealthDeclaration(req, res, next) {
  try {
    const declaration = await HealthDeclaration.findOne({
      visitorIdRef: req.params.id
    }).lean();

    if (!declaration) {
      throw new AppError('Health declaration record not found.', 404, 'NOT_FOUND');
    }

    await recordAuditLog({
      req,
      action: 'HEALTH_DECLARATION_VIEWED',
      resource: 'health_declaration',
      resourceId: req.params.id
    });

    res.json({
      success: true,
      data: declaration
    });
  } catch (err) {
    next(err);
  }
}
