import mongoose from 'mongoose';

const attemptAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    selectedOptionIds: { type: [String], default: [] }
  },
  { _id: false }
);

const assessmentAttemptSchema = new mongoose.Schema(
  {
    attemptToken: { type: String, required: true, unique: true },
    questionnaireVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuestionnaireVersion',
      required: true
    },
    versionNumber: { type: Number, required: true },
    visitorName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    answers: { type: [attemptAnswerSchema], default: [] },
    submittedAt: { type: Date, default: Date.now },
    isFinalized: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const AssessmentAttempt = mongoose.model('AssessmentAttempt', assessmentAttemptSchema);
