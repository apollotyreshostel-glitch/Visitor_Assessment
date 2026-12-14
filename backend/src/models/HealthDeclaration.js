import mongoose from 'mongoose';

const declarationResponseSchema = new mongoose.Schema(
  {
    declarationId: { type: String, required: true },
    statement: { type: String, required: true },
    answer: { type: String, enum: ['Yes', 'No'], required: true }
  },
  { _id: false }
);

const healthDeclarationSchema = new mongoose.Schema(
  {
    visitorIdRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      unique: true
    },
    responses: { type: [declarationResponseSchema], default: [] },
    acknowledged: { type: Boolean, required: true },
    acknowledgedAt: { type: Date, required: true, default: Date.now }
  },
  { timestamps: true }
);

export const HealthDeclaration = mongoose.model('HealthDeclaration', healthDeclarationSchema);
