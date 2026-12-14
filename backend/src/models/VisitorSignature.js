import mongoose from 'mongoose';

const visitorSignatureSchema = new mongoose.Schema(
  {
    visitorIdRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      unique: true
    },
    signatureText: { type: String, required: true, trim: true },
    signatureDataUrl: { type: String, default: '' },
    signedByName: { type: String, required: true, trim: true },
    signedAt: { type: Date, required: true, default: Date.now }
  },
  { timestamps: true }
);

export const VisitorSignature = mongoose.model('VisitorSignature', visitorSignatureSchema);
