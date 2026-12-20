import { Visitor } from '../models/Visitor.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { getKolkataParts } from '../utils/dateTime.js';
import { computeValidityStatus } from '../utils/validity.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const { startDate, endDate } = req.query;
    const now = new Date();
    const todayParts = getKolkataParts(now);
    const todayStart = new Date(`${todayParts.dateString}T00:00:00+05:30`);
    const todayEnd = new Date(`${todayParts.dateString}T23:59:59.999+05:30`);

    const dateFilter = {};
    if (startDate) {
      dateFilter.$gte = new Date(`${startDate}T00:00:00+05:30`);
    }
    if (endDate) {
      dateFilter.$lte = new Date(`${endDate}T23:59:59.999+05:30`);
    }

    const visitorMatch = Object.keys(dateFilter).length
      ? { registrationTimestamp: dateFilter }
      : {};
    const assessmentMatch = Object.keys(dateFilter).length
      ? { assessmentDate: dateFilter, visitorIdRef: { $ne: null } }
      : { visitorIdRef: { $ne: null } };

    const [
      totalVisitors,
      todaysVisitors,
      activeVisitors,
      expiredVisitors,
      assessmentsCompleted,
      avgScoreAgg,
      monthlyAgg,
      dailyAgg,
      companyAgg,
      buAgg,
      scoreBucketsAgg,
      assessmentStatusAgg,
      recentRegistrationsRaw,
      recentlyExpiredRaw,
      latestAssessments,
      settings,
      questionnaire
    ] = await Promise.all([
      Visitor.countDocuments(visitorMatch),
      Visitor.countDocuments({
        registrationTimestamp: { $gte: todayStart, $lte: todayEnd }
      }),
      Visitor.countDocuments({
        ...visitorMatch,
        expiryDate: { $gte: now }
      }),
      Visitor.countDocuments({
        ...visitorMatch,
        expiryDate: { $lt: now }
      }),
      AssessmentResult.countDocuments(assessmentMatch),
      AssessmentResult.aggregate([
        { $match: assessmentMatch },
        {
          $group: {
            _id: null,
            avgPercentage: { $avg: '$percentage' }
          }
        }
      ]),
      Visitor.aggregate([
        { $match: visitorMatch },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m',
                date: '$registrationTimestamp',
                timezone: 'Asia/Kolkata'
              }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $limit: 12 }
      ]),
      Visitor.aggregate([
        { $match: visitorMatch },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$registrationTimestamp',
                timezone: 'Asia/Kolkata'
              }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: -1 } },
        { $limit: 14 }
      ]),
      Visitor.aggregate([
        { $match: visitorMatch },
        { $group: { _id: '$companyName', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      Visitor.aggregate([
        { $match: visitorMatch },
        { $group: { _id: '$buArea', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      AssessmentResult.aggregate([
        { $match: assessmentMatch },
        {
          $bucket: {
            groupBy: '$percentage',
            boundaries: [0, 40, 60, 80, 101],
            default: 'Other',
            output: { count: { $sum: 1 } }
          }
        }
      ]),
      AssessmentResult.aggregate([
        { $match: assessmentMatch },
        { $group: { _id: '$assessmentStatus', count: { $sum: 1 } } }
      ]),
      Visitor.find(visitorMatch)
        .sort({ registrationTimestamp: -1 })
        .limit(6)
        .populate('assessmentResultId', 'obtainedMarks maximumMarks percentage assessmentStatus')
        .lean(),
      Visitor.find({ ...visitorMatch, expiryDate: { $lt: now } })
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
      ApplicationSettings.findOne({ key: 'global' }).lean(),
      Questionnaire.findOne({ key: 'primary_safety_assessment' }).lean()
    ]);

    const averageAssessmentScore = avgScoreAgg[0]?.avgPercentage
      ? Number(avgScoreAgg[0].avgPercentage.toFixed(1))
      : 0;

    const bucketLabels = {
      0: '0% - 39%',
      40: '40% - 59%',
      60: '60% - 79%',
      80: '80% - 100%'
    };
    const scoreDistributionMap = new Map(
      scoreBucketsAgg.map((b) => [String(b._id), b.count])
    );
    const assessmentPerformance = ['0', '40', '60', '80'].map((key) => ({
      range: bucketLabels[key],
      count: scoreDistributionMap.get(key) || 0
    }));

    const recentRegistrations = recentRegistrationsRaw.map((v) => ({
      id: v._id,
      visitorId: v.visitorId,
      visitorName: v.visitorName,
      companyName: v.companyName,
      whomToMeet: v.whomToMeet,
      buArea: v.buArea,
      mobileNumber: v.mobileNumber,
      visitDateString: v.visitDateString,
      visitTimeString: v.visitTimeString,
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
    }));

    const recentlyExpired = recentlyExpiredRaw.map((v) => ({
      id: v._id,
      visitorId: v.visitorId,
      visitorName: v.visitorName,
      companyName: v.companyName,
      buArea: v.buArea,
      expiryDate: v.expiryDate,
      validityStatus: 'Expired'
    }));

    const assessmentStatusMap = new Map(
      assessmentStatusAgg.map((s) => [String(s._id || ''), s.count])
    );
    const passedCount = assessmentStatusMap.get('Passed') || 0;
    const failedCount = assessmentStatusMap.get('Failed') || 0;
    const completedStatusCount = assessmentStatusMap.get('Completed') || 0;
    const pendingAnswerKeyCount = assessmentStatusMap.get('Pending Answer Key') || 0;
    const unassessedVisitorsCount = Math.max(0, totalVisitors - assessmentsCompleted);

    const uniqueCompaniesCount = await Visitor.distinct('companyName', visitorMatch);
    const todaysAssessmentsCount = await AssessmentResult.countDocuments({
      visitorIdRef: { $ne: null },
      assessmentDate: { $gte: todayStart, $lte: todayEnd }
    });

    res.json({
      success: true,
      data: {
        summaryCards: {
          totalVisitors,
          todaysVisitors,
          activeVisitors,
          expiredVisitors,
          assessmentsCompleted,
          assessmentsPending: pendingAnswerKeyCount + unassessedVisitorsCount,
          assessmentsPassed: passedCount,
          assessmentsFailed: failedCount,
          assessmentsCompletedOnly: completedStatusCount,
          pendingAnswerKeyCount,
          averageAssessmentScore
        },
        charts: {
          monthlyRegistration: monthlyAgg.map((m) => ({
            month: m._id,
            visitors: m.count
          })),
          dailyRegistration: [...dailyAgg].reverse().map((d) => ({
            date: d._id,
            visitors: d.count
          })),
          activeVsExpired: [
            { name: 'Active', value: activeVisitors },
            { name: 'Expired', value: expiredVisitors }
          ],
          assessmentPerformance,
          assessmentStatusBreakdown: [
            { status: 'Passed', count: passedCount },
            { status: 'Failed', count: failedCount },
            { status: 'Completed', count: completedStatusCount },
            { status: 'Pending Answer Key', count: pendingAnswerKeyCount }
          ],
          companyWiseStats: companyAgg.map((c) => ({
            company: c._id,
            visitors: c.count
          })),
          buWiseStats: buAgg.map((b) => ({
            buArea: b._id,
            visitors: b.count
          }))
        },
        sections: {
          recentRegistrations,
          recentlyExpired,
          latestAssessmentActivities: latestAssessments,
          quickStats: {
            uniqueCompanies: uniqueCompaniesCount.length,
            topBuArea: buAgg[0]?._id || 'N/A',
            topBuCount: buAgg[0]?.count || 0,
            todaysAssessments: todaysAssessmentsCount,
            activeRatePercent:
              totalVisitors > 0
                ? Number(((activeVisitors / totalVisitors) * 100).toFixed(1))
                : 0
          }
        },
        systemReadiness: {
          validityConfigured: Boolean(settings?.validityConfig?.isConfigured),
          questionnairePublished: Boolean(questionnaire?.publishedVersionId),
          declarationsConfigured:
            (settings?.content?.healthDeclarations || []).filter((d) => d.active).length > 0,
          qrActive: Boolean(settings?.qrConfig?.isActive)
        }
      }
    });
  } catch (err) {
    next(err);
  }
}
