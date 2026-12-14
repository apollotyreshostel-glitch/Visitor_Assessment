import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    optionId: { type: String, required: true },
    text: { type: String, required: true, trim: true }
  },
  { _id: false }
);

export const questionSubSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    order: { type: Number, required: true },
    prompt: { type: String, default: '', trim: true },
    type: {
      type: String,
      enum: ['single_choice', 'multiple_choice', 'true_false'],
      required: true,
      default: 'single_choice'
    },
    options: { type: [optionSchema], default: [] },
    correctOptionIds: { type: [String], default: [] },
    marks: { type: Number, required: true, min: 0, default: 1 },
    explanation: { type: String, default: '', trim: true },
    isEnabled: { type: Boolean, default: true },
    isRequired: { type: Boolean, default: true },
    isConfigured: { type: Boolean, default: true }
  },
  { _id: false }
);

const questionnaireSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'primary_safety_assessment' },
    documentReference: { type: String, default: 'FR-89S-91/00/14.02.2023' },
    title: {
      type: String,
      required: true,
      default: 'Apollo Tyres Visitor Safety Assessment'
    },
    description: {
      type: String,
      default: 'Official Apollo Tyres Visitor Questionnaire (FR-89S-91/00/14.02.2023).'
    },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    currentDraftVersion: { type: Number, default: 1 },
    publishedVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuestionnaireVersion',
      default: null
    },
    publishedVersionNumber: { type: Number, default: 0 },
    passPercentage: { type: Number, default: null, min: 0, max: 100 },
    autoEvaluateEnabled: { type: Boolean, default: false },
    questions: { type: [questionSubSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const Questionnaire = mongoose.model('Questionnaire', questionnaireSchema);
