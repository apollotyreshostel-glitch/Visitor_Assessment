import { ApplicationSettings } from '../models/ApplicationSettings.js';
import { Questionnaire } from '../models/Questionnaire.js';
import { QuestionnaireVersion } from '../models/QuestionnaireVersion.js';
import {
  OFFICIAL_DOCUMENT_REFERENCE,
  OFFICIAL_QUESTIONS,
  OFFICIAL_HEALTH_DECLARATIONS,
  OFFICIAL_DECLARATION_ACKNOWLEDGEMENT
} from './officialQuestionnaire.js';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import mongoose from 'mongoose';

export async function importOfficialQuestionnaire({ force = false, actorId = null } = {}) {
  let questionnaire = await Questionnaire.findOne({ key: 'primary_safety_assessment' });
  if (!questionnaire) {
    questionnaire = new Questionnaire({ key: 'primary_safety_assessment' });
  }

  const shouldImportQuestions =
    force || (questionnaire.questions.length === 0 && !questionnaire.publishedVersionId);

  if (shouldImportQuestions) {
    questionnaire.documentReference = OFFICIAL_DOCUMENT_REFERENCE;
    questionnaire.title = 'Apollo Tyres Visitor Safety Assessment';
    questionnaire.description = `Official Apollo Tyres Visitor Questionnaire (${OFFICIAL_DOCUMENT_REFERENCE}).`;
    questionnaire.questions = OFFICIAL_QUESTIONS.map((q) => ({
      ...q,
      options: q.options.map((o) => ({ ...o })),
      correctOptionIds: [...q.correctOptionIds]
    }));
    questionnaire.autoEvaluateEnabled = true;
    questionnaire.passPercentage = null;
    questionnaire.updatedBy = actorId;
    await questionnaire.save();

    const activeQuestions = questionnaire.questions.filter(
      (q) => q.isEnabled && q.isConfigured !== false
    );
    const totalMarks = activeQuestions.reduce((sum, q) => sum + Number(q.marks || 0), 0);
    const nextVersionNumber = (questionnaire.publishedVersionNumber || 0) + 1;

    const version = await QuestionnaireVersion.create({
      questionnaireId: questionnaire._id,
      versionNumber: nextVersionNumber,
      documentReference: questionnaire.documentReference,
      title: questionnaire.title,
      description: questionnaire.description,
      passPercentage: null,
      autoEvaluateEnabled: true,
      questions: questionnaire.questions,
      totalActiveQuestions: activeQuestions.length,
      totalMarks,
      publishedAt: new Date(),
      publishedBy: actorId
    });

    questionnaire.publishedVersionId = version._id;
    questionnaire.publishedVersionNumber = nextVersionNumber;
    questionnaire.currentDraftVersion = nextVersionNumber + 1;
    questionnaire.status = 'published';
    await questionnaire.save();
  }

  let settings = await ApplicationSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = new ApplicationSettings({ key: 'global' });
  }

  const shouldImportDeclarations =
    force || !settings.content?.healthDeclarations || settings.content.healthDeclarations.length === 0;

  if (shouldImportDeclarations) {
    settings.content.healthDeclarations = OFFICIAL_HEALTH_DECLARATIONS.map((d) => ({ ...d }));
    settings.content.declarationAcknowledgementText = OFFICIAL_DECLARATION_ACKNOWLEDGEMENT;
    if (actorId) settings.updatedBy = actorId;
    await settings.save();
  }

  return { questionnaire, settings };
}

if (process.argv[1] && process.argv[1].endsWith('importOfficial.js')) {
  (async () => {
    try {
      await connectDB(env.mongoUri, { useInMemoryDb: env.useInMemoryDb });
      const forceFlag = process.argv.includes('--force');
      const { questionnaire, settings } = await importOfficialQuestionnaire({ force: forceFlag });
      console.log(
        `Official questionnaire (${questionnaire.documentReference}) status: ${questionnaire.status}, published v${questionnaire.publishedVersionNumber}, questions: ${questionnaire.questions.length} (${questionnaire.questions.filter((q) => q.isEnabled && q.isConfigured !== false).length} active), declarations: ${settings.content.healthDeclarations.length}.`
      );
    } catch (err) {
      console.error('Official import failed:', err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}
