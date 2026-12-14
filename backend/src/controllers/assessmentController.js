import { AssessmentResult } from '../models/AssessmentResult.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getAssessments(req, res, next) {
  try {
    const {
      search = '',
      startDate = '',
      endDate = '',
      company = '',
      status = '',
      sortBy = 'assessmentDate',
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

    const filter = { visitorIdRef: { $ne: null } };

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { visitorCode: regex },
        { visitorName: regex },
        { companyName: regex },
        { mobileNumber: regex }
      ];
    }

    if (company.trim()) {
      filter.companyName = company.trim();
    }

    if (status.trim()) {
      filter.assessmentStatus = status.trim();
    }

    if (startDate || endDate) {
      filter.assessmentDate = {};
      if (startDate) {
        filter.assessmentDate.$gte = new Date(`${startDate}T00:00:00+05:30`);
      }
      if (endDate) {
        filter.assessmentDate.$lte = new Date(`${endDate}T23:59:59.999+05:30`);
      }
    }

    const allowedSort = new Set([
      'visitorCode',
      'visitorName',
      'companyName',
      'mobileNumber',
      'assessmentDate',
      'totalQuestionsEvaluated',
      'maximumMarks',
      'obtainedMarks',
      'percentage',
      'assessmentStatus'
    ]);
    const safeSortBy = allowedSort.has(sortBy) ? sortBy : 'assessmentDate';
    const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = isExport ? 5000 : Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = isExport ? 0 : (pageNum - 1) * limitNum;

    const [total, items, distinctCompanies, distinctStatuses] = await Promise.all([
      AssessmentResult.countDocuments(filter),
      AssessmentResult.find(filter)
        .select('-questionBreakdown')
        .sort({ [safeSortBy]: safeSortOrder })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      AssessmentResult.distinct('companyName', { visitorIdRef: { $ne: null } }),
      AssessmentResult.distinct('assessmentStatus', { visitorIdRef: { $ne: null } })
    ]);

    if (isExport) {
      await recordAuditLog({
        req,
        action: 'ASSESSMENT_REPORTS_EXPORTED',
        resource: 'assessments',
        details: { count: items.length }
      });
    }

    res.json({
      success: true,
      data: {
        items: items.map((item) => ({
          id: item._id,
          visitorId: item.visitorCode,
          visitorRefId: item.visitorIdRef,
          visitorName: item.visitorName,
          companyName: item.companyName,
          mobileNumber: item.mobileNumber,
          assessmentDate: item.assessmentDate,
          totalQuestionsEvaluated: item.totalQuestionsEvaluated,
          maximumMarks: item.maximumMarks,
          obtainedMarks: item.obtainedMarks,
          percentage: item.percentage,
          correctCount: item.correctCount,
          incorrectCount: item.incorrectCount,
          assessmentStatus: item.assessmentStatus,
          versionNumber: item.versionNumber
        })),
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1
        },
        filters: {
          companies: distinctCompanies.sort(),
          statuses: distinctStatuses.sort()
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getAssessmentDetail(req, res, next) {
  try {
    const result = await AssessmentResult.findById(req.params.id).lean();
    if (!result) {
      throw new AppError('Assessment result not found.', 404, 'ASSESSMENT_NOT_FOUND');
    }

    res.json({
      success: true,
      data: {
        id: result._id,
        visitorId: result.visitorCode,
        visitorName: result.visitorName,
        companyName: result.companyName,
        mobileNumber: result.mobileNumber,
        assessmentDate: result.assessmentDate,
        versionNumber: result.versionNumber,
        totalQuestionsEvaluated: result.totalQuestionsEvaluated,
        maximumMarks: result.maximumMarks,
        obtainedMarks: result.obtainedMarks,
        percentage: result.percentage,
        correctCount: result.correctCount,
        incorrectCount: result.incorrectCount,
        assessmentStatus: result.assessmentStatus,
        passPercentageApplied: result.passPercentageApplied,
        questionBreakdown: result.questionBreakdown
      }
    });
  } catch (err) {
    next(err);
  }
}
