import { Visitor } from '../models/Visitor.js';
import { computeValidityStatus, AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function searchCheckingVisitors(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.json({
        success: true,
        data: {
          matches: []
        }
      });
    }

    const regex = new RegExp(escapeRegex(q), 'i');
    const now = new Date();

    const visitors = await Visitor.find({
      $or: [
        { mobileNumber: regex },
        { visitorName: regex },
        { companyName: regex },
        { visitorId: regex }
      ]
    })
      .sort({ registrationTimestamp: -1 })
      .limit(25)
      .select(
        'visitorId visitorName companyName mobileNumber whomToMeet buArea visitDateString visitTimeString visitDateTime expiryDate registrationTimestamp'
      )
      .lean();

    const matches = visitors.map((v) => ({
      id: v._id,
      visitorId: v.visitorId,
      visitorName: v.visitorName,
      companyName: v.companyName,
      mobileNumber: v.mobileNumber,
      whomToMeet: v.whomToMeet,
      buArea: v.buArea,
      visitDateString: v.visitDateString,
      visitTimeString: v.visitTimeString,
      visitDateTime: v.visitDateTime,
      expiryDate: v.expiryDate,
      validityStatus: computeValidityStatus(v.expiryDate, now)
    }));

    await recordAuditLog({
      req,
      action: 'VISITOR_VALIDITY_CHECKED',
      resource: 'checking',
      details: { query: q, matchCount: matches.length }
    });

    res.json({
      success: true,
      data: {
        matches
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getCheckingVisitorById(req, res, next) {
  try {
    const visitor = await Visitor.findById(req.params.id)
      .select(
        'visitorId visitorName companyName mobileNumber whomToMeet buArea visitDateString visitTimeString visitDateTime expiryDate registrationTimestamp'
      )
      .lean();

    if (!visitor) {
      throw new AppError('No Visitor Record Found.', 404, 'VISITOR_NOT_FOUND');
    }

    res.json({
      success: true,
      data: {
        id: visitor._id,
        visitorId: visitor.visitorId,
        visitorName: visitor.visitorName,
        companyName: visitor.companyName,
        mobileNumber: visitor.mobileNumber,
        whomToMeet: visitor.whomToMeet,
        buArea: visitor.buArea,
        visitDateString: visitor.visitDateString,
        visitTimeString: visitor.visitTimeString,
        visitDateTime: visitor.visitDateTime,
        expiryDate: visitor.expiryDate,
        validityStatus: computeValidityStatus(visitor.expiryDate, new Date())
      }
    });
  } catch (err) {
    next(err);
  }
}
