import crypto from 'crypto';
import { z } from 'zod';
import { Questionnaire } from '../models/Questionnaire.js';
import { QuestionnaireVersion } from '../models/QuestionnaireVersion.js';
import { importOfficialQuestionnaire } from '../utils/importOfficial.js';
import { OFFICIAL_DOCUMENT_REFERENCE } from '../utils/officialQuestionnaire.js';
import { AppError } from '../utils/validity.js';
import { recordAuditLog } from '../utils/audit.js';

const optionSchema = z.object({
  optionId: z.string().min(1).optional(),
  text: z.string().trim().min(1, 'Option text cannot be empty.')
});

export const questionInputSchema = z.object({
  prompt: z.string().trim().min(3, 'Question prompt must be at least 3 characters.'),
  type: z.enum(['single_choice', 'multiple_choice', 'true_false']),
  options: z.array(optionSchema).optional().default([]),
  correctOptionIds: z.array(z.string()).optional().default([]),
  marks: z.coerce.number().min(0, 'Marks must be 0 or greater.').default(1),
  explanation: z.string().trim().optional().default(''),
  isEnabled: z.boolean().optional().default(true),
  isRequired: z.boolean().optional().default(true)
});

export const metaInputSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.'),
  description: z.string().trim().optional().default(''),
  passPercentage: z
    .preprocess(
      (val) => (val === null || val === undefined || val === '' ? null : Number(val)),
      z.number().min(0).max(100).nullable()
    )
    .optional()
    .default(null),
  autoEvaluateEnabled: z.boolean().optional().default(false)
});

export const reorderSchema = z.object({
  orderedQuestionIds: z.array(z.string().min(1)).min(1)
});

function normalizeOptions(type, rawOptions) {
  if (type === 'true_false') {
    if (rawOptions && rawOptions.length === 2) {
      return rawOptions.map((o, idx) => ({
        optionId: o.optionId || `opt_${idx === 0 ? 'true' : 'false'}`,
        text: o.text.trim()
      }));
    }
    return [
      { optionId: 'opt_true', text: 'True' },
      { optionId: 'opt_false', text: 'False' }
    ];
  }
  return (rawOptions || []).map((o) => ({
    optionId: o.optionId || `opt_${crypto.randomUUID().slice(0, 8)}`,
    text: o.text.trim()
  }));
}

function validateQuestionForSave(type, options, correctOptionIds) {
  if (options.length < 2) {
    throw new AppError('Each question must have at least 2 answer options.', 400, 'INVALID_OPTIONS');
  }
  const optionIdSet = new Set(options.map((o) => o.optionId));
  const filteredCorrect = (correctOptionIds || []).filter((id) => optionIdSet.has(id));
  if ((type === 'single_choice' || type === 'true_false') && filteredCorrect.length > 1) {
    throw new AppError(
      'Single-choice and True/False questions can only have one correct answer.',
      400,
      'INVALID_ANSWER_KEY'
    );
  }
  return filteredCorrect;
}

async function getOrCreatePrimaryQuestionnaire() {
  let doc = await Questionnaire.findOne({ key: 'primary_safety_assessment' });
  if (!doc) {
    doc = await Questionnaire.create({ key: 'primary_safety_assessment' });
  }
  return doc;
}

export async function getQuestionnaire(req, res, next) {
  try {
    const questionnaire = await getOrCreatePrimaryQuestionnaire();
    const versions = await QuestionnaireVersion.find({
      questionnaireId: questionnaire._id
    })
      .select('versionNumber title totalActiveQuestions totalMarks autoEvaluateEnabled passPercentage publishedAt')
      .sort({ versionNumber: -1 })
      .limit(25)
      .lean();

    res.json({
      success: true,
      data: {
        questionnaire,
        versions
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateQuestionnaireMeta(req, res, next) {
  try {
    const { title, description, passPercentage, autoEvaluateEnabled } = req.validatedBody;
    const questionnaire = await getOrCreatePrimaryQuestionnaire();

    if (autoEvaluateEnabled) {
      const activeQuestions = questionnaire.questions.filter(
        (q) => q.isEnabled && q.isConfigured !== false
      );
      if (activeQuestions.length === 0) {
        throw new AppError(
          'Add at least one active question before enabling automatic evaluation.',
          400,
          'NO_ACTIVE_QUESTIONS'
        );
      }
      const missingKey = activeQuestions.find(
        (q) => !q.correctOptionIds || q.correctOptionIds.length === 0
      );
      if (missingKey) {
        throw new AppError(
          `Question "${missingKey.prompt}" does not have a configured correct answer key. Configure all answer keys before enabling automatic evaluation.`,
          400,
          'MISSING_ANSWER_KEY'
        );
      }
    }

    questionnaire.title = title;
    questionnaire.description = description;
    questionnaire.passPercentage = passPercentage;
    questionnaire.autoEvaluateEnabled = autoEvaluateEnabled;
    questionnaire.status = 'draft';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    await recordAuditLog({
      req,
      action: 'QUESTIONNAIRE_META_UPDATED',
      resource: 'questionnaire',
      resourceId: questionnaire._id.toString()
    });

    res.json({ success: true, data: questionnaire });
  } catch (err) {
    next(err);
  }
}

export async function addQuestion(req, res, next) {
  try {
    const body = req.validatedBody;
    const questionnaire = await getOrCreatePrimaryQuestionnaire();

    const options = normalizeOptions(body.type, body.options);
    const correctOptionIds = validateQuestionForSave(
      body.type,
      options,
      body.correctOptionIds
    );

    const nextOrder =
      questionnaire.questions.length > 0
        ? Math.max(...questionnaire.questions.map((q) => q.order)) + 1
        : 1;

    const newQuestion = {
      questionId: `q_${crypto.randomUUID().slice(0, 10)}`,
      order: nextOrder,
      prompt: body.prompt,
      type: body.type,
      options,
      correctOptionIds,
      marks: body.marks,
      explanation: body.explanation || '',
      isEnabled: body.isEnabled,
      isRequired: body.isRequired,
      isConfigured: true
    };

    questionnaire.questions.push(newQuestion);
    questionnaire.status = 'draft';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    await recordAuditLog({
      req,
      action: 'QUESTION_ADDED',
      resource: 'questionnaire',
      resourceId: newQuestion.questionId,
      details: { prompt: newQuestion.prompt }
    });

    res.status(201).json({ success: true, data: questionnaire });
  } catch (err) {
    next(err);
  }
}

export async function updateQuestion(req, res, next) {
  try {
    const body = req.validatedBody;
    const { questionId } = req.params;
    const questionnaire = await getOrCreatePrimaryQuestionnaire();

    const idx = questionnaire.questions.findIndex((q) => q.questionId === questionId);
    if (idx === -1) {
      throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');
    }

    const options = normalizeOptions(body.type, body.options);
    const correctOptionIds = validateQuestionForSave(
      body.type,
      options,
      body.correctOptionIds
    );

    const existing = questionnaire.questions[idx];
    questionnaire.questions[idx] = {
      questionId: existing.questionId,
      order: existing.order,
      prompt: body.prompt,
      type: body.type,
      options,
      correctOptionIds,
      marks: body.marks,
      explanation: body.explanation || '',
      isEnabled: body.isEnabled,
      isRequired: body.isRequired,
      isConfigured: true
    };

    // If autoEvaluateEnabled was true and an enabled question lost its answer key, turn it off safely
    if (
      questionnaire.autoEvaluateEnabled &&
      body.isEnabled &&
      correctOptionIds.length === 0
    ) {
      questionnaire.autoEvaluateEnabled = false;
    }

    questionnaire.status = 'draft';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    await recordAuditLog({
      req,
      action: 'QUESTION_UPDATED',
      resource: 'questionnaire',
      resourceId: questionId
    });

    res.json({ success: true, data: questionnaire });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuestion(req, res, next) {
  try {
    const { questionId } = req.params;
    const questionnaire = await getOrCreatePrimaryQuestionnaire();

    const beforeLen = questionnaire.questions.length;
    questionnaire.questions = questionnaire.questions.filter(
      (q) => q.questionId !== questionId
    );
    if (questionnaire.questions.length === beforeLen) {
      throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');
    }

    questionnaire.questions
      .sort((a, b) => a.order - b.order)
      .forEach((q, idx) => {
        q.order = idx + 1;
      });

    questionnaire.status = 'draft';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    await recordAuditLog({
      req,
      action: 'QUESTION_DELETED',
      resource: 'questionnaire',
      resourceId: questionId
    });

    res.json({ success: true, data: questionnaire });
  } catch (err) {
    next(err);
  }
}

export async function reorderQuestions(req, res, next) {
  try {
    const { orderedQuestionIds } = req.validatedBody;
    const questionnaire = await getOrCreatePrimaryQuestionnaire();

    const map = new Map(questionnaire.questions.map((q) => [q.questionId, q]));
    const reordered = [];
    orderedQuestionIds.forEach((id) => {
      if (map.has(id)) {
        reordered.push(map.get(id));
        map.delete(id);
      }
    });
    for (const remaining of map.values()) {
      reordered.push(remaining);
    }

    reordered.forEach((q, index) => {
      q.order = index + 1;
    });

    questionnaire.questions = reordered;
    questionnaire.status = 'draft';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    res.json({ success: true, data: questionnaire });
  } catch (err) {
    next(err);
  }
}

export async function publishQuestionnaire(req, res, next) {
  try {
    const questionnaire = await getOrCreatePrimaryQuestionnaire();
    const sorted = [...questionnaire.questions].sort((a, b) => a.order - b.order);
    const activeQuestions = sorted.filter((q) => q.isEnabled && q.isConfigured !== false);

    if (activeQuestions.length === 0) {
      throw new AppError(
        'Cannot publish an empty questionnaire. Enable at least one question.',
        400,
        'VALIDATION_FAILED'
      );
    }

    for (const q of activeQuestions) {
      if (!q.prompt?.trim()) {
        throw new AppError('Every active question must have a prompt.', 400, 'VALIDATION_FAILED');
      }
      if (!q.options || q.options.length < 2) {
        throw new AppError(
          `Question "${q.prompt}" must have at least 2 options.`,
          400,
          'VALIDATION_FAILED'
        );
      }
      if (questionnaire.autoEvaluateEnabled && (!q.correctOptionIds || q.correctOptionIds.length === 0)) {
        throw new AppError(
          `Question "${q.prompt}" is missing a correct answer key while automatic evaluation is enabled.`,
          400,
          'MISSING_ANSWER_KEY'
        );
      }
    }

    const nextVersionNumber = (questionnaire.publishedVersionNumber || 0) + 1;
    const totalMarks = activeQuestions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

    const version = await QuestionnaireVersion.create({
      questionnaireId: questionnaire._id,
      versionNumber: nextVersionNumber,
      documentReference: questionnaire.documentReference || OFFICIAL_DOCUMENT_REFERENCE,
      title: questionnaire.title,
      description: questionnaire.description,
      passPercentage: questionnaire.passPercentage,
      autoEvaluateEnabled: questionnaire.autoEvaluateEnabled,
      questions: sorted,
      totalActiveQuestions: activeQuestions.length,
      totalMarks,
      publishedAt: new Date(),
      publishedBy: req.user._id
    });

    questionnaire.publishedVersionId = version._id;
    questionnaire.publishedVersionNumber = nextVersionNumber;
    questionnaire.currentDraftVersion = nextVersionNumber + 1;
    questionnaire.status = 'published';
    questionnaire.updatedBy = req.user._id;
    await questionnaire.save();

    await recordAuditLog({
      req,
      action: 'QUESTIONNAIRE_PUBLISHED',
      resource: 'questionnaire_version',
      resourceId: version._id.toString(),
      details: { versionNumber: nextVersionNumber, totalActiveQuestions: activeQuestions.length }
    });

    res.json({
      success: true,
      message: `Published questionnaire version v${nextVersionNumber}.`,
      data: {
        questionnaire,
        publishedVersion: version
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getQuestionnaireVersions(req, res, next) {
  try {
    const versions = await QuestionnaireVersion.find()
      .sort({ versionNumber: -1 })
      .populate('publishedBy', 'name email')
      .lean();
    res.json({ success: true, data: versions });
  } catch (err) {
    next(err);
  }
}

export async function importOfficialDraft(req, res, next) {
  try {
    const force = req.body?.force === true;
    const { questionnaire } = await importOfficialQuestionnaire({
      force,
      actorId: req.user._id
    });
    const versions = await QuestionnaireVersion.find({
      questionnaireId: questionnaire._id
    })
      .select('versionNumber documentReference title totalActiveQuestions totalMarks autoEvaluateEnabled passPercentage publishedAt')
      .sort({ versionNumber: -1 })
      .limit(25)
      .lean();

    await recordAuditLog({
      req,
      action: 'OFFICIAL_QUESTIONNAIRE_IMPORTED',
      resource: 'questionnaire',
      resourceId: questionnaire._id.toString(),
      details: { force, documentReference: questionnaire.documentReference }
    });

    res.json({
      success: true,
      message: 'Official Apollo Tyres questionnaire imported and published.',
      data: { questionnaire, versions }
    });
  } catch (err) {
    next(err);
  }
}
