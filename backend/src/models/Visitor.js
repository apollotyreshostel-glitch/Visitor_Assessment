import mongoose from 'mongoose';

const visitorSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true, trim: true },
    visitorName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    whomToMeet: { type: String, required: true, trim: true },
    buArea: { type: String, required: true, trim: true },
    visitDateString: { type: String, required: true },
    visitTimeString: { type: String, required: true },
    visitDateTime: { type: Date, required: true },
    registrationTimestamp: { type: Date, required: true, default: Date.now },
    expiryDate: { type: Date, required: true },
    validityConfigSnapshot: {
      durationValue: { type: Number, required: true },
      durationUnit: { type: String, enum: ['hours', 'days'], required: true },
      ruleMode: { type: String, enum: ['from_visit_time', 'end_of_expiry_day'], required: true }
    },
    mobileNumber: { type: String, required: true, trim: true },
    assessmentResultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AssessmentResult',
      required: true
    },
    healthDeclarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HealthDeclaration',
      required: true
    },
    signatureId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitorSignature',
      required: true
    },
    submissionIdempotencyKey: { type: String, required: true, unique: true }
  },
  { timestamps: true }
);

visitorSchema.index({ mobileNumber: 1 });
visitorSchema.index({ visitorName: 1 });
visitorSchema.index({ companyName: 1 });
visitorSchema.index({ buArea: 1 });
visitorSchema.index({ registrationTimestamp: -1 });
visitorSchema.index({ expiryDate: 1 });
visitorSchema.index({ visitDateTime: -1 });

export const Visitor = mongoose.model('Visitor', visitorSchema);
