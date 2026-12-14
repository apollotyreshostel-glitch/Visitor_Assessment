import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    userId: { type: String, sparse: true, unique: true, uppercase: true, trim: true },
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true },
    roleType: {
      type: String,
      enum: ['super_admin', 'user'],
      default: 'user',
      required: true
    },
    useCustomPermissions: { type: Boolean, default: false },
    permissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    department: { type: String, default: '', trim: true },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        return ret;
      }
    }
  }
);

userSchema.index({ name: 'text', email: 'text' });

export const User = mongoose.model('User', userSchema);
