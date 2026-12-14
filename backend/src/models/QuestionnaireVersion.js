import mongoose from 'mongoose';
import { questionSubSchema } from './Questionnaire.js';

const questionnaireVersionSchema = new mongoose.Schema(
  {
    questionnaireId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Questionnaire',
      required: true
    },
    versionNumber: { type: Number, required: true },
    documentReference: { type: String, default: 'FR-89S-91/00/14.02.2023' },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    passPercentage: { type: Number, default: null },
    autoEvaluateEnabled: { type: Boolean, default: false },
    questions: { type: [questionSubSchema], default: [] },
    totalActiveQuestions: { type: Number, required: true },
    totalMarks: { type: Number, required: true },
    publishedAt: { type: Date, default: Date.now },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

questionnaireVersionSchema.index({ questionnaireId: 1, versionNumber: -1 }, { unique: true });

export const QuestionnaireVersion = mongoose.model(
  'QuestionnaireVersion',
  questionnaireVersionSchema
);
