import { Visitor } from '../models/Visitor.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AssessmentAttempt } from '../models/AssessmentAttempt.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { getKolkataParts } from '../utils/dateTime.js';
import { computeValidityStatus } from '../utils/validity.js';

const KOLKATA_TZ = 'Asia/Kolkata';

function buildDateFilter(startDate, endDate) {
  const dateFilter = {};
  if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    dateFilter.$gte = new Date(`${startDate}T00:00:00+05:30`);
  }
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    dateFilter.$lte = new Date(`${endDate}T23:59:59.999+05:30`);
  }
  return dateFilter;
}

function mergeCheckInVsCheckOutSeries(dailyCheckIns, dailyExpiries, limit = 14) {
  const map = new Map();
  for (const row of dailyCheckIns) {
    const key = row._id;
    if (!key) continue;
    map.set(key, { date: key, checkIns: row.count || 0, checkOuts: 0 });
  }
  for (const row of dailyExpiries) {
    const key = row._id;
    if (!key) continue;
    const existing = map.get(key) || { date: key, checkIns: 0, checkOuts: 0 };
    existing.checkOuts = row.count || 0;
    map.set(key, existing);
  }
  return Array.from(map.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit);
}

/**
 * Aggregated enterprise dashboard analytics endpoint.
 * All metrics, trends, activity feeds, and smart alerts are derived strictly from live MongoDB records.
 */
export async function getDashboardSummary(req, res, next) {
  try {
    const { startDate = '', endDate = '' } = req.query;
    const now = new Date();
    const todayParts = getKolkataParts(now);
    const todayStart = new Date(`${todayParts.dateString}T00:00:00+05:30`);
    const todayEnd = new Date(`${todayParts.dateString}T23:59:59.999+05:30`);

    const dateFilter = buildDateFilter(startDate, endDate);
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const visitorMatch = hasDateFilter ? { registrationTimestamp: dateFilter } : {};
    const assessmentMatch = hasDateFilter
      ? { assessmentDate: dateFilter, visitorIdRef: { $ne: null } }
      : { visitorIdRef: { $ne: null } };
    const expiredMatch = hasDateFilter
      ? { ...visitorMatch, expiryDate: { $lt: now } }
      : { expiryDate: { $lt: now } };
    const attemptIncompleteMatch = hasDateFilter
      ? { isFinalized: false, submittedAt: dateFilter }
      : { isFinalized: false };
    const securityAuditMatch = hasDateFilter
      ? { action: 'VISITOR_VALIDITY_CHECKED', createdAt: dateFilter }
      : { action: 'VISITOR_VALIDITY_CHECKED' };

    const [
      visitorFacetResult,
      assessmentFacetResult,
      todaysVisitors,
      todaysAssessmentsCount,
      incompleteWorkflowsCount,
      securityChecksCount,
      todaysSecurityChecks,
      recentRegistrationsRaw,
      recentCheckInsRaw,
      recentCheckOutsRaw,
      latestAssessments,
      recentSecurityLogsRaw,
      settings,
      questionnaire
    ] = await Promise.all([
      Visitor.aggregate([
        { $match: visitorMatch },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalVisitors: { $sum: 1 },
                  activeVisitors: {
                    $sum: { $cond: [{ $gte: ['$expiryDate', now] }, 1, 0] }
                  },
                  expiredVisitors: {
                    $sum: { $cond: [{ $lt: ['$expiryDate', now] }, 1, 0] }
                  },
                  companies: { $addToSet: '$companyName' }
                }
              }
            ],
            monthly: [
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%Y-%m',
                      date: '$registrationTimestamp',
                      timezone: KOLKATA_TZ
                    }
                  },
                  count: { $sum: 1 }
                }
              },
              { $sort: { _id: -1 } },
              { $limit: 12 },
              { $sort: { _id: 1 } }
            ],
            weekly: [
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%G-W%V',
                      date: '$registrationTimestamp',
                      timezone: KOLKATA_TZ
                    }
                  },
                  count: { $sum: 1 }
                }
              },
              { $sort: { _id: -1 } },
              { $limit: 12 },
              { $sort: { _id: 1 } }
            ],
            daily: [
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%Y-%m-%d',
                      date: '$registrationTimestamp',
                      timezone: KOLKATA_TZ
                    }
                  },
                  count: { $sum: 1 }
                }
              },
              { $sort: { _id: -1 } },
              { $limit: 30 },
              { $sort: { _id: 1 } }
            ],
            dailyExpiries: [
              { $match: { expiryDate: { $lt: now } } },
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%Y-%m-%d',
                      date: '$expiryDate',
                      timezone: KOLKATA_TZ
                    }
                  },
                  count: { $sum: 1 }
                }
              },
              { $sort: { _id: -1 } },
              { $limit: 30 }
            ],
            companies: [
              { $group: { _id: '$companyName', count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 10 }
            ],
            buAreas: [
              { $group: { _id: '$buArea', count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 10 }
            ]
          }
        }
      ]),
      AssessmentResult.aggregate([
        { $match: assessmentMatch },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  assessmentsCompleted: { $sum: 1 },
                  avgPercentage: { $avg: '$percentage' }
                }
              }
            ],
            statuses: [{ $group: { _id: '$assessmentStatus', count: { $sum: 1 } } }],
            scoreBuckets: [
              {
                $bucket: {
                  groupBy: '$percentage',
                  boundaries: [0, 40, 60, 80, 101],
                  default: 'Other',
                  output: { count: { $sum: 1 } }
                }
              }
            ],
            completionTrend: [
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: '%Y-%m-%d',
                      date: '$assessmentDate',
                      timezone: KOLKATA_TZ
                    }
                  },
                  completed: { $sum: 1 },
                  passed: {
                    $sum: { $cond: [{ $eq: ['$assessmentStatus', 'Passed'] }, 1, 0] }
                  },
                  failed: {
                    $sum: { $cond: [{ $eq: ['$assessmentStatus', 'Failed'] }, 1, 0] }
                  },
                  avgScore: { $avg: '$percentage' }
                }
              },
              { $sort: { _id: -1 } },
              { $limit: 21 },
              { $sort: { _id: 1 } }
            ]
          }
        }
      ]),
      Visitor.countDocuments({
        registrationTimestamp: { $gte: todayStart, $lte: todayEnd }
      }),
      AssessmentResult.countDocuments({
        visitorIdRef: { $ne: null },
        assessmentDate: { $gte: todayStart, $lte: todayEnd }
      }),
      AssessmentAttempt.countDocuments(attemptIncompleteMatch),
      AuditLog.countDocuments(securityAuditMatch),
      AuditLog.countDocuments({
        action: 'VISITOR_VALIDITY_CHECKED',
        createdAt: { $gte: todayStart, $lte: todayEnd }
      }),
      Visitor.find(visitorMatch)
        .sort({ registrationTimestamp: -1 })
        .limit(6)
        .populate('assessmentResultId', 'obtainedMarks maximumMarks percentage assessmentStatus')
        .lean(),
      Visitor.find({ ...visitorMatch, expiryDate: { $gte: now } })
        .sort({ visitDateTime: -1, registrationTimestamp: -1 })
        .limit(6)
        .lean(),
      Visitor.find(expiredMatch)
        .sort({ expiryDate: -1 })
        .limit(6)
        .lean(),
      AssessmentResult.find(assessmentMatch)
        .sort({ assessmentDate: -1 })
        .limit(6)
        .select(
          'visitorCode visitorName companyName assessmentDate obtainedMarks maximumMarks percentage assessmentStatus versionNumber'
        )
        .lean(),
      AuditLog.find(securityAuditMatch)
        .sort({ createdAt: -1 })
        .limit(6)
        .select('actorEmail actorRole action details createdAt')
        .lean(),
      ApplicationSettings.findOne({ key: 'global' }).lean(),
      Questionnaire.findOne({ key: 'primary_safety_assessment' }).lean()
    ]);

    const vFacet = visitorFacetResult[0] || {};
    const vTotals = vFacet.totals?.[0] || {};
    const totalVisitors = vTotals.totalVisitors || 0;
    const activeVisitors = vTotals.activeVisitors || 0;
    const expiredVisitors = vTotals.expiredVisitors || 0;
    const uniqueCompaniesCount = Array.isArray(vTotals.companies)
      ? vTotals.companies.filter(Boolean).length
      : 0;

    const aFacet = assessmentFacetResult[0] || {};
    const aSummary = aFacet.summary?.[0] || {};
    const assessmentsCompleted = aSummary.assessmentsCompleted || 0;
    const averageAssessmentScore = aSummary.avgPercentage
      ? Number(aSummary.avgPercentage.toFixed(1))
      : 0;

    const assessmentStatusMap = new Map(
      (aFacet.statuses || []).map((s) => [String(s._id || ''), s.count])
    );
    const passedCount = assessmentStatusMap.get('Passed') || 0;
    const failedCount = assessmentStatusMap.get('Failed') || 0;
    const completedStatusCount = assessmentStatusMap.get('Completed') || 0;
    const pendingAnswerKeyCount = assessmentStatusMap.get('Pending Answer Key') || 0;
    const unassessedVisitorsCount = Math.max(0, totalVisitors - assessmentsCompleted);
    const assessmentsPending = pendingAnswerKeyCount + unassessedVisitorsCount + incompleteWorkflowsCount;

    const bucketLabels = {
      0: '0% - 39%',
      40: '40% - 59%',
      60: '60% - 79%',
      80: '80% - 100%'
    };
    const scoreDistributionMap = new Map(
      (aFacet.scoreBuckets || []).map((b) => [String(b._id), b.count])
    );
    const assessmentPerformance = ['0', '40', '60', '80'].map((key) => ({
      range: bucketLabels[key],
      count: scoreDistributionMap.get(key) || 0
    }));

    const formatVisitorItem = (v) => ({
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
      assessment: v.assessmentResultId
        ? {
            obtainedMarks: v.assessmentResultId.obtainedMarks,
            maximumMarks: v.assessmentResultId.maximumMarks,
            percentage: v.assessmentResultId.percentage,
            status: v.assessmentResultId.assessmentStatus
          }
        : null
    });

    const recentRegistrations = recentRegistrationsRaw.map(formatVisitorItem);
    const recentCheckIns = recentCheckInsRaw.map((v) => ({
      ...formatVisitorItem(v),
      gateStatus: 'Inside Premises'
    }));
    const recentCheckOuts = recentCheckOutsRaw.map((v) => ({
      ...formatVisitorItem(v),
      validityStatus: 'Expired',
      gateStatus: 'Validity Completed'
    }));
    const recentlyExpired = recentCheckOuts;

    // Combine gate checking verifications + cleared active pass approvals from DB
    const recentSecurityApprovals = recentSecurityLogsRaw.length > 0
      ? recentSecurityLogsRaw.map((log) => ({
          id: log._id,
          type: 'Gate Verification',
          visitorName: log.details?.query ? `Query: "${log.details.query}"` : 'Security Lookup',
          visitorId: `${log.details?.matchCount ?? 0} match(es)`,
          companyName: log.actorEmail || 'Gate Security',
          buArea: log.actorRole || 'Checking',
          timestamp: log.createdAt,
          status: (log.details?.matchCount ?? 0) > 0 ? 'Verified' : 'No Match'
        }))
      : recentCheckInsRaw.map((v) => ({
          id: v._id,
          type: 'Pass Cleared',
          visitorName: v.visitorName,
          visitorId: v.visitorId,
          companyName: v.companyName,
          buArea: v.buArea,
          timestamp: v.registrationTimestamp,
          status: 'Active Pass'
        }));

    const companyWiseStats = (vFacet.companies || []).map((c) => ({
      company: c._id,
      visitors: c.count
    }));
    const buWiseStats = (vFacet.buAreas || []).map((b) => ({
      buArea: b._id,
      visitors: b.count
    }));

    const dailyRegistration = (vFacet.daily || []).map((d) => ({
      date: d._id,
      visitors: d.count
    }));
    const weeklyRegistration = (vFacet.weekly || []).map((w) => ({
      week: w._id,
      visitors: w.count
    }));
    const monthlyRegistration = (vFacet.monthly || []).map((m) => ({
      month: m._id,
      visitors: m.count
    }));
    const checkInVsCheckOut = mergeCheckInVsCheckOutSeries(
      vFacet.daily || [],
      vFacet.dailyExpiries || [],
      14
    );
    const assessmentCompletionTrend = (aFacet.completionTrend || []).map((t) => ({
      date: t._id,
      completed: t.completed || 0,
      passed: t.passed || 0,
      failed: t.failed || 0,
      avgScore: t.avgScore ? Number(t.avgScore.toFixed(1)) : 0
    }));

    // Real Smart Alerts derived from MongoDB state
    const alerts = [];
    if (expiredVisitors > 0) {
      alerts.push({
        id: 'expired_passes',
        severity: 'danger',
        title: `${expiredVisitors} Visitor Pass${expiredVisitors === 1 ? '' : 'es'} Expired`,
        description: 'Pass validity has elapsed; visitors must re-register for renewed site entry.',
        count: expiredVisitors,
        route: '/reports',
        permission: 'view_reports'
      });
    }
    if (assessmentsPending > 0) {
      alerts.push({
        id: 'pending_assessments',
        severity: 'warning',
        title: `${assessmentsPending} Pending Assessment${assessmentsPending === 1 ? '' : 's'}`,
        description:
          pendingAnswerKeyCount > 0
            ? `${pendingAnswerKeyCount} assessment(s) awaiting answer key and ${unassessedVisitorsCount + incompleteWorkflowsCount} incomplete submission(s).`
            : 'Visitor assessments awaiting final evaluation or completion.',
        count: assessmentsPending,
        route: '/assessment-panel',
        permission: 'view_assessment_panel'
      });
    }
    if (activeVisitors > 0 && todaysSecurityChecks === 0) {
      alerts.push({
        id: 'pending_security_verification',
        severity: 'info',
        title: `${activeVisitors} Active Pass${activeVisitors === 1 ? '' : 'es'} — Gate Check Pending Today`,
        description: 'No security validity checks logged today for currently active visitor passes.',
        count: activeVisitors,
        route: '/checking',
        permission: 'access_checking'
      });
    }
    if (activeVisitors > 0) {
      alerts.push({
        id: 'currently_inside',
        severity: 'success',
        title: `${activeVisitors} Visitor${activeVisitors === 1 ? '' : 's'} With Valid Premises Access`,
        description: 'Authorized active passes valid as of current server time (IST).',
        count: activeVisitors,
        route: '/checking',
        permission: 'access_checking'
      });
    }
    if (incompleteWorkflowsCount > 0) {
      alerts.push({
        id: 'incomplete_workflows',
        severity: 'warning',
        title: `${incompleteWorkflowsCount} Incomplete Visitor Registration Workflow${incompleteWorkflowsCount === 1 ? '' : 's'}`,
        description: 'Assessment attempts started without completing Health Declaration and final signature.',
        count: incompleteWorkflowsCount,
        route: '/reports',
        permission: 'view_reports'
      });
    }

    res.json({
      success: true,
      data: {
        summaryCards: {
          totalVisitors,
          todaysVisitors,
          activeVisitors,
          currentlyInsidePremises: activeVisitors,
          visitorsCheckedOut: expiredVisitors,
          expiredVisitors,
          assessmentsCompleted,
          assessmentsPending,
          assessmentsPassed: passedCount,
          assessmentsFailed: failedCount,
          assessmentsCompletedOnly: completedStatusCount,
          pendingAnswerKeyCount,
          incompleteWorkflowsCount,
          securityChecksCount,
          todaysSecurityChecks,
          averageAssessmentScore
        },
        charts: {
          dailyRegistration,
          weeklyRegistration,
          monthlyRegistration,
          activeVsExpired: [
            { name: 'Active (Inside)', value: activeVisitors },
            { name: 'Expired / Exited', value: expiredVisitors }
          ],
          assessmentPerformance,
          assessmentPassVsFail: [
            { name: 'Passed', value: passedCount },
            { name: 'Failed', value: failedCount },
            { name: 'Completed (Ungraded)', value: completedStatusCount },
            { name: 'Pending Key', value: pendingAnswerKeyCount }
          ].filter((item) => item.value > 0),
          assessmentStatusBreakdown: [
            { status: 'Passed', count: passedCount },
            { status: 'Failed', count: failedCount },
            { status: 'Completed', count: completedStatusCount },
            { status: 'Pending Answer Key', count: pendingAnswerKeyCount }
          ],
          companyWiseStats,
          buWiseStats,
          checkInVsCheckOut,
          assessmentCompletionTrend
        },
        sections: {
          recentRegistrations,
          recentlyExpired,
          recentCheckIns,
          recentCheckOuts,
          recentSecurityApprovals,
          latestAssessmentActivities: latestAssessments,
          quickStats: {
            uniqueCompanies: uniqueCompaniesCount,
            topBuArea: buWiseStats[0]?.buArea || 'N/A',
            topBuCount: buWiseStats[0]?.visitors || 0,
            todaysAssessments: todaysAssessmentsCount,
            todaysSecurityChecks,
            activeRatePercent:
              totalVisitors > 0
                ? Number(((activeVisitors / totalVisitors) * 100).toFixed(1))
                : 0
          }
        },
        alerts,
        systemReadiness: {
          validityConfigured: Boolean(settings?.validityConfig?.isConfigured),
          questionnairePublished: Boolean(questionnaire?.publishedVersionId),
          declarationsConfigured:
            (settings?.content?.healthDeclarations || []).filter((d) => d.active).length > 0,
          qrActive: Boolean(settings?.qrConfig?.isActive)
        },
        meta: {
          generatedAt: now.toISOString(),
          startDate: startDate || null,
          endDate: endDate || null,
          timezone: KOLKATA_TZ
        }
      }
    });
  } catch (err) {
    next(err);
  }
}
