import mongoose from 'mongoose';

const importBatchRecordSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    visitorId: { type: String, default: '' },
    visitorName: { type: String, default: '' },
    companyName: { type: String, default: '' },
    mobileNumber: { type: String, default: '' },
    visitDateString: { type: String, default: '' },
    obtainedMarks: { type: Number, default: 0 },
    maximumMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    assessmentStatus: { type: String, default: '' },
    status: { type: String, default: 'IMPORTED' }
  },
  { _id: false }
);

const importBatchErrorSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    visitorName: { type: String, default: '—' },
    mobileNumber: { type: String, default: '—' },
    field: { type: String, default: '' },
    originalValue: { type: String, default: '' },
    error: { type: String, required: true },
    result: { type: String, default: 'SKIPPED' },
    suggestion: { type: String, default: '' }
  },
  { _id: false }
);

const importBatchSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, unique: true, index: true },
    originalFilename: { type: String, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    uploadedByEmail: { type: String, default: '' },
    uploadedByName: { type: String, default: '' },
    uploadDate: { type: Date, default: Date.now },
    totalRows: { type: Number, default: 0 },
    successfulCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['COMPLETED', 'PARTIAL', 'FAILED'],
      default: 'COMPLETED'
    },
    records: { type: [importBatchRecordSchema], default: [] },
    errors: { type: [importBatchErrorSchema], default: [] }
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);

importBatchSchema.index({ uploadDate: -1 });

export const ImportBatch = mongoose.model('ImportBatch', importBatchSchema);
