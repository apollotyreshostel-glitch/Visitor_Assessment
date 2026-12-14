import mongoose from 'mongoose';

const questionBreakdownSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    order: { type: Number, required: true },
    prompt: { type: String, required: true },
    type: { type: String, required: true },
    options: [
      {
        optionId: String,
        text: String,
        _id: false
      }
    ],
    selectedOptionIds: { type: [String], default: [] },
    correctOptionIds: { type: [String], default: [] },
    isCorrect: { type: Boolean, default: null },
    marksPossible: { type: Number, required: true },
    marksAwarded: { type: Number, required: true },
    explanation: { type: String, default: '' }
  },
  { _id: false }
);

const assessmentResultSchema = new mongoose.Schema(
  {
    visitorIdRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Visitor', default: null },
    visitorCode: { type: String, default: null },
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AssessmentAttempt',
      required: true,
      unique: true
    },
    questionnaireVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuestionnaireVersion',
      required: true
    },
    versionNumber: { type: Number, required: true },
    visitorName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    assessmentDate: { type: Date, required: true, default: Date.now },
    totalQuestionsEvaluated: { type: Number, required: true },
    maximumMarks: { type: Number, required: true },
    obtainedMarks: { type: Number, required: true },
    percentage: { type: Number, required: true },
    correctCount: { type: Number, required: true },
    incorrectCount: { type: Number, required: true },
    assessmentStatus: {
      type: String,
      enum: ['Completed', 'Passed', 'Failed', 'Pending Answer Key'],
      required: true
    },
    passPercentageApplied: { type: Number, default: null },
    questionBreakdown: { type: [questionBreakdownSchema], default: [] }
  },
  { timestamps: true }
);

assessmentResultSchema.index({ assessmentDate: -1 });
assessmentResultSchema.index({ companyName: 1 });
assessmentResultSchema.index({ assessmentStatus: 1 });
assessmentResultSchema.index({ visitorIdRef: 1 });

export const AssessmentResult = mongoose.model('AssessmentResult', assessmentResultSchema);
