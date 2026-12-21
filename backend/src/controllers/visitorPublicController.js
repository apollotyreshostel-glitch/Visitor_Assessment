import crypto from 'crypto';
import { z } from 'zod';
import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { QuestionnaireVersion } from '../models/QuestionnaireVersion.js';
import { AssessmentAttempt } from '../models/AssessmentAttempt.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { HealthDeclaration } from '../models/HealthDeclaration.js';
import { VisitorSignature } from '../models/VisitorSignature.js';
import { Visitor } from '../models/Visitor.js';
import { VisitArea } from '../models/VisitArea.js';
import { HostEmployee } from '../models/HostEmployee.js';
import { ensureDefaultVisitAreas } from '../utils/defaultVisitAreas.js';
import { ensureDefaultHostEmployees } from '../utils/defaultHostEmployees.js';
import { getNowInKolkata, parseKolkataDateTime } from '../utils/dateTime.js';
import { AppError, calculateExpiryDate } from '../utils/validity.js';
import { generateUniqueVisitorId } from '../utils/visitorId.js';
import { recordAuditLog } from '../utils/audit.js';

export function normalizeIndianMobile(raw) {
  const digits = String(raw || '').replace(/[\s\-()]/g, '');
  let normalized = digits;
  if (normalized.startsWith('+91')) {
    normalized = normalized.slice(3);
  } else if (normalized.startsWith('91') && normalized.length === 12) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('0') && normalized.length === 11) {
    normalized = normalized.slice(1);
  }
  return normalized;
}

const indianMobileSchema = z
  .string()
  .transform((v) => normalizeIndianMobile(v))
  .refine((v) => /^[6-9]\d{9}$/.test(v), {
    message: 'Please enter a valid 10-digit Indian mobile number.'
  });

const visitorDetailsSchema = z.object({
  visitorName: z.string().trim().min(2, 'Visitor Name is required.'),
  companyName: z.string().trim().min(2, 'Company Name is required.'),
  whomToMeet: z.string().trim().min(1, 'Whom to Meet is required.'),
  buArea: z.string().trim().min(1, 'BU / Area of Visit is required.'),
  visitDateString: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid visit date.'),
  visitTimeString: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid visit time.'),
  mobileNumber: indianMobileSchema
});

export const checkMobileSchema = z.object({
  mobileNumber: indianMobileSchema
});

async function findActiveVisitorByMobile(mobileNumber) {
  const now = new Date();
  return Visitor.findOne({
    mobileNumber,
    expiryDate: { $gte: now }
  })
    .sort({ expiryDate: -1 })
    .select(
      'visitorId visitorName companyName buArea visitDateString visitTimeString expiryDate'
    )
    .lean();
}

const mobileRegistrationLocks = new Map();

async function withMobileLock(mobileNumber, task) {
  const prev = mobileRegistrationLocks.get(mobileNumber) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  mobileRegistrationLocks.set(mobileNumber, chained);

  await prev;
  try {
    return await task();
  } finally {
    release();
    if (mobileRegistrationLocks.get(mobileNumber) === chained) {
      mobileRegistrationLocks.delete(mobileNumber);
    }
  }
}

function formatActiveVisitorSummary(activeVisitor) {
  return {
    visitorId: activeVisitor.visitorId,
    visitorName: activeVisitor.visitorName,
    companyName: activeVisitor.companyName,
    buArea: activeVisitor.buArea,
    visitDateString: activeVisitor.visitDateString,
    visitTimeString: activeVisitor.visitTimeString,
    expiryDate: activeVisitor.expiryDate,
    validityStatus: 'Active'
  };
}

async function assertNoActiveRegistration(mobileNumber) {
  const activeVisitor = await findActiveVisitorByMobile(mobileNumber);
  if (activeVisitor) {
    throw new AppError(
      'This mobile number is already registered with active validity.',
      409,
      'ALREADY_REGISTERED_ACTIVE',
      formatActiveVisitorSummary(activeVisitor)
    );
  }
}

export const submitAssessmentSchema = z.object({
  visitorDetails: visitorDetailsSchema,
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptionIds: z.array(z.string()).default([])
      })
    )
    .default([])
});

export const finalRegisterSchema = z.object({
  visitorDetails: visitorDetailsSchema,
  attemptToken: z.string().min(1, 'Completed assessment token is required.'),
  healthDeclaration: z.object({
    responses: z
      .array(
        z.object({
          declarationId: z.string().min(1),
          answer: z.enum(['Yes', 'No'])
        })
      )
      .default([]),
    acknowledged: z.literal(true, {
      error: 'Mandatory acknowledgement must be accepted.'
    })
  }),
  signatureText: z
    .string()
    .trim()
    .min(2, 'Signature is required.')
    .max(150, 'Signature must be 150 characters or fewer.'),
  submissionIdempotencyKey: z.string().min(8, 'Submission key is required.')
});

export async function getPublicVisitorInit(_req, res, next) {
  try {
    await Promise.all([ensureDefaultVisitAreas(), ensureDefaultHostEmployees()]);
    const [settings, questionnaire, activeAreas, activeEmployees] = await Promise.all([
      ApplicationSettings.findOne({ key: 'global' }).lean(),
      Questionnaire.findOne({ key: 'primary_safety_assessment' }).lean(),
      VisitArea.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
      HostEmployee.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean()
    ]);

    const serverNow = getNowInKolkata();
    const qrActive = settings?.qrConfig?.isActive ?? true;
    const validityConfigured = Boolean(settings?.validityConfig?.isConfigured);

    let publishedPayload = null;
    if (questionnaire?.publishedVersionId) {
      const version = await QuestionnaireVersion.findById(
        questionnaire.publishedVersionId
      ).lean();
      if (version) {
        // NEVER expose correctOptionIds or explanation before assessment submission
        const publicQuestions = version.questions
          .filter((q) => q.isEnabled && q.isConfigured !== false)
          .sort((a, b) => a.order - b.order)
          .map((q) => ({
            questionId: q.questionId,
            order: q.order,
            prompt: q.prompt,
            type: q.type,
            options: q.options.map((o) => ({ optionId: o.optionId, text: o.text })),
            marks: q.marks,
            isRequired: q.isRequired
          }));

        publishedPayload = {
          versionId: version._id,
          versionNumber: version.versionNumber,
          documentReference: version.documentReference || 'FR-89S-91/00/14.02.2023',
          title: version.title,
          description: version.description,
          autoEvaluateEnabled: version.autoEvaluateEnabled,
          questions: publicQuestions
        };
      }
    }

    const activeDeclarations = (settings?.content?.healthDeclarations || [])
      .filter((d) => d.active)
      .map((d) => ({
        id: d.id,
        text: d.text,
        required: d.required
      }));

    res.json({
      success: true,
      data: {
        serverNow,
        qrActive,
        validityConfigured,
        buAreas: activeAreas.map((a) => a.name),
        visitAreas: activeAreas.map((a) => ({ id: a._id, name: a.name })),
        whomToMeetOptions: activeEmployees.map((e) => e.name),
        hostEmployees: activeEmployees.map((e) => ({ id: e._id, name: e.name })),
        questionnaire: publishedPayload,
        healthDeclarations: activeDeclarations,
        declarationAcknowledgementText:
          settings?.content?.declarationAcknowledgementText || ''
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function checkPublicVisitorMobile(req, res, next) {
  try {
    const { mobileNumber } = req.validatedBody;
    const settings = await ApplicationSettings.findOne({ key: 'global' }).lean();
    if (settings?.qrConfig && !settings.qrConfig.isActive) {
      throw new AppError(
        'Visitor registration QR code is currently inactive.',
        403,
        'QR_INACTIVE'
      );
    }

    const activeVisitor = await findActiveVisitorByMobile(mobileNumber);
    if (activeVisitor) {
      return res.json({
        success: true,
        data: {
          alreadyRegistered: true,
          message: 'Already Registered — this mobile number currently has an active visitor pass.',
          activeVisitor: formatActiveVisitorSummary(activeVisitor)
        }
      });
    }

    return res.json({
      success: true,
      data: {
        alreadyRegistered: false
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function submitPublicAssessment(req, res, next) {
  try {
    const { visitorDetails, answers } = req.validatedBody;
    const [settings, questionnaire] = await Promise.all([
      ApplicationSettings.findOne({ key: 'global' }).lean(),
      Questionnaire.findOne({ key: 'primary_safety_assessment' }).lean()
    ]);

    if (settings && settings.qrConfig && !settings.qrConfig.isActive) {
      throw new AppError(
        'Visitor registration QR code is currently inactive.',
        403,
        'QR_INACTIVE'
      );
    }

    await assertNoActiveRegistration(visitorDetails.mobileNumber);

    if (!questionnaire?.publishedVersionId) {
      throw new AppError(
        'Safety assessment questionnaire is not yet published by Super Admin.',
        422,
        'QUESTIONNAIRE_NOT_PUBLISHED'
      );
    }

    const version = await QuestionnaireVersion.findById(
      questionnaire.publishedVersionId
    ).lean();
    if (!version) {
      throw new AppError('Published questionnaire version not found.', 404, 'NOT_FOUND');
    }

    const activeQuestions = version.questions
      .filter((q) => q.isEnabled && q.isConfigured !== false)
      .sort((a, b) => a.order - b.order);

    const answerMap = new Map(
      answers.map((a) => [a.questionId, Array.from(new Set(a.selectedOptionIds || []))])
    );

    // Validate required questions and selection cardinality
    for (const q of activeQuestions) {
      const selected = answerMap.get(q.questionId) || [];
      if (q.isRequired && selected.length === 0) {
        throw new AppError(
          `Please answer S.No. ${q.order}: "${q.prompt}"`,
          400,
          'REQUIRED_QUESTION_UNANSWERED'
        );
      }
      if ((q.type === 'single_choice' || q.type === 'true_false') && selected.length > 1) {
        throw new AppError(
          `S.No. ${q.order} accepts only a single selection.`,
          400,
          'INVALID_SELECTION_COUNT'
        );
      }
    }

    let maximumMarks = 0;
    let obtainedMarks = 0;
    let correctCount = 0;
    let incorrectCount = 0;

    const questionBreakdown = activeQuestions.map((q) => {
      const selectedOptionIds = answerMap.get(q.questionId) || [];
      const correctOptionIds = q.correctOptionIds || [];
      const marksPossible = Number(q.marks || 0);
      maximumMarks += marksPossible;

      let isCorrect = null;
      let marksAwarded = 0;

      if (version.autoEvaluateEnabled && correctOptionIds.length > 0) {
        const sortedSelected = [...selectedOptionIds].sort();
        const sortedCorrect = [...correctOptionIds].sort();
        const exactMatch =
          sortedSelected.length === sortedCorrect.length &&
          sortedSelected.every((val, i) => val === sortedCorrect[i]);
        isCorrect = exactMatch;
        if (exactMatch) {
          marksAwarded = marksPossible;
          obtainedMarks += marksPossible;
          correctCount += 1;
        } else {
          incorrectCount += 1;
        }
      }

      return {
        questionId: q.questionId,
        order: q.order,
        prompt: q.prompt,
        type: q.type,
        options: q.options.map((o) => ({ optionId: o.optionId, text: o.text })),
        selectedOptionIds,
        correctOptionIds: version.autoEvaluateEnabled ? correctOptionIds : [],
        isCorrect,
        marksPossible,
        marksAwarded,
        explanation: version.autoEvaluateEnabled ? q.explanation || '' : ''
      };
    });

    const percentage =
      version.autoEvaluateEnabled && maximumMarks > 0
        ? Number(((obtainedMarks / maximumMarks) * 100).toFixed(2))
        : 0;

    let assessmentStatus = 'Completed';
    if (!version.autoEvaluateEnabled) {
      assessmentStatus = 'Pending Answer Key';
    } else if (
      typeof version.passPercentage === 'number' &&
      !Number.isNaN(version.passPercentage)
    ) {
      assessmentStatus = percentage >= version.passPercentage ? 'Passed' : 'Failed';
    }

    const attemptToken = crypto.randomUUID();
    const attempt = await AssessmentAttempt.create({
      attemptToken,
      questionnaireVersionId: version._id,
      versionNumber: version.versionNumber,
      visitorName: visitorDetails.visitorName,
      companyName: visitorDetails.companyName,
      mobileNumber: visitorDetails.mobileNumber,
      answers: activeQuestions.map((q) => ({
        questionId: q.questionId,
        selectedOptionIds: answerMap.get(q.questionId) || []
      })),
      submittedAt: new Date(),
      isFinalized: false
    });

    const result = await AssessmentResult.create({
      attemptId: attempt._id,
      questionnaireVersionId: version._id,
      versionNumber: version.versionNumber,
      visitorName: visitorDetails.visitorName,
      companyName: visitorDetails.companyName,
      mobileNumber: visitorDetails.mobileNumber,
      assessmentDate: new Date(),
      totalQuestionsEvaluated: activeQuestions.length,
      maximumMarks,
      obtainedMarks,
      percentage,
      correctCount,
      incorrectCount,
      assessmentStatus,
      passPercentageApplied: version.passPercentage,
      questionBreakdown
    });

    res.status(201).json({
      success: true,
      data: {
        attemptToken,
        assessmentResultId: result._id,
        summary: {
          visitorName: visitorDetails.visitorName,
          versionNumber: version.versionNumber,
          autoEvaluateEnabled: version.autoEvaluateEnabled,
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
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function finalizePublicVisitorRegistration(req, res, next) {
  try {
    const {
      visitorDetails,
      attemptToken,
      healthDeclaration,
      signatureText,
      submissionIdempotencyKey
    } = req.validatedBody;

    const responsePayload = await withMobileLock(visitorDetails.mobileNumber, async () => {
      // 1. Idempotency check to prevent duplicate submissions
      const existingByKey = await Visitor.findOne({ submissionIdempotencyKey })
        .populate(
          'assessmentResultId',
          'totalQuestionsEvaluated maximumMarks obtainedMarks percentage assessmentStatus'
        )
        .populate('signatureId', 'signatureText signedAt')
        .lean();
      if (existingByKey) {
        return {
          status: 200,
          body: {
            success: true,
            duplicatePrevented: true,
            data: {
              visitorId: existingByKey.visitorId,
              visitorName: existingByKey.visitorName,
              companyName: existingByKey.companyName,
              whomToMeet: existingByKey.whomToMeet,
              buArea: existingByKey.buArea,
              mobileNumber: existingByKey.mobileNumber,
              visitDateString: existingByKey.visitDateString,
              visitTimeString: existingByKey.visitTimeString,
              registrationTimestamp: existingByKey.registrationTimestamp,
              expiryDate: existingByKey.expiryDate,
              signatureText: existingByKey.signatureId?.signatureText || '',
              assessment: existingByKey.assessmentResultId
            }
          }
        };
      }

      const settings = await ApplicationSettings.findOne({ key: 'global' }).lean();
      if (settings?.qrConfig && !settings.qrConfig.isActive) {
        throw new AppError(
          'Visitor registration QR code is currently inactive.',
          403,
          'QR_INACTIVE'
        );
      }

      await assertNoActiveRegistration(visitorDetails.mobileNumber);

      // 2. Verify AssessmentAttempt & AssessmentResult
      const attempt = await AssessmentAttempt.findOne({ attemptToken });
      if (!attempt) {
        throw new AppError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
      }
      if (attempt.isFinalized) {
        throw new AppError(
          'This assessment attempt has already been submitted.',
          409,
          'ALREADY_SUBMITTED'
        );
      }

      const assessmentResult = await AssessmentResult.findOne({ attemptId: attempt._id });
      if (!assessmentResult) {
        throw new AppError('Assessment result not found.', 404, 'RESULT_NOT_FOUND');
      }

      // 4. Validate active health declarations
      const activeDeclarations = (settings?.content?.healthDeclarations || []).filter(
        (d) => d.active
      );
      const responseMap = new Map(
        healthDeclaration.responses.map((r) => [r.declarationId, r.answer])
      );

      const validatedResponses = activeDeclarations.map((decl) => {
        const answer = responseMap.get(decl.id);
        if (decl.required && !answer) {
          throw new AppError(
            `Please answer declaration: "${decl.text}"`,
            400,
            'DECLARATION_REQUIRED'
          );
        }
        return {
          declarationId: decl.id,
          statement: decl.text,
          answer: answer || 'No'
        };
      });

      // 5. Compute visitDateTime & expiryDate strictly using configured validity settings
      const visitDateTime = parseKolkataDateTime(
        visitorDetails.visitDateString,
        visitorDetails.visitTimeString
      );
      const expiryDate = calculateExpiryDate(visitDateTime, settings?.validityConfig);

      const registrationTimestamp = new Date();
      const visitorId = await generateUniqueVisitorId(registrationTimestamp);

      // 6. Persist Visitor, HealthDeclaration, VisitorSignature and link AssessmentResult
      const visitor = new Visitor({
        visitorId,
        visitorName: visitorDetails.visitorName,
        companyName: visitorDetails.companyName,
        whomToMeet: visitorDetails.whomToMeet,
        buArea: visitorDetails.buArea,
        visitDateString: visitorDetails.visitDateString,
        visitTimeString: visitorDetails.visitTimeString,
        visitDateTime,
        registrationTimestamp,
        expiryDate,
        validityConfigSnapshot: {
          durationValue: settings.validityConfig.durationValue,
          durationUnit: settings.validityConfig.durationUnit,
          ruleMode: settings.validityConfig.ruleMode
        },
        mobileNumber: visitorDetails.mobileNumber,
        assessmentResultId: assessmentResult._id,
        submissionIdempotencyKey
      });

      const healthDoc = await HealthDeclaration.create({
        visitorIdRef: visitor._id,
        responses: validatedResponses,
        acknowledged: true,
        acknowledgedAt: registrationTimestamp
      });

      const signatureDoc = await VisitorSignature.create({
        visitorIdRef: visitor._id,
        signatureText,
        signedByName: visitorDetails.visitorName,
        signedAt: registrationTimestamp
      });

      visitor.healthDeclarationId = healthDoc._id;
      visitor.signatureId = signatureDoc._id;
      await visitor.save();

      attempt.isFinalized = true;
      await attempt.save();

      assessmentResult.visitorIdRef = visitor._id;
      assessmentResult.visitorCode = visitor.visitorId;
      assessmentResult.visitorName = visitor.visitorName;
      assessmentResult.companyName = visitor.companyName;
      assessmentResult.mobileNumber = visitor.mobileNumber;
      await assessmentResult.save();

      await recordAuditLog({
        req,
        action: 'VISITOR_REGISTERED',
        resource: 'visitor',
        resourceId: visitor.visitorId,
        details: {
          companyName: visitor.companyName,
          buArea: visitor.buArea,
          expiryDate: visitor.expiryDate
        }
      });

      // Public response deliberately excludes private health declaration answers
      return {
        status: 201,
        body: {
          success: true,
          data: {
            visitorId: visitor.visitorId,
            visitorName: visitor.visitorName,
            companyName: visitor.companyName,
            whomToMeet: visitor.whomToMeet,
            buArea: visitor.buArea,
            mobileNumber: visitor.mobileNumber,
            visitDateString: visitor.visitDateString,
            visitTimeString: visitor.visitTimeString,
            registrationTimestamp: visitor.registrationTimestamp,
            expiryDate: visitor.expiryDate,
            validityStatus: 'Active',
            signatureText: signatureDoc.signatureText,
            assessment: {
              totalQuestionsEvaluated: assessmentResult.totalQuestionsEvaluated,
              maximumMarks: assessmentResult.maximumMarks,
              obtainedMarks: assessmentResult.obtainedMarks,
              percentage: assessmentResult.percentage,
              assessmentStatus: assessmentResult.assessmentStatus
            }
          }
        }
      };
    });

    res.status(responsePayload.status).json(responsePayload.body);
  } catch (err) {
    next(err);
  }
}
