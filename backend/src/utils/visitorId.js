import mongoose from 'mongoose';
import { getKolkataParts } from './dateTime.js';

const counterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

export async function generateUniqueVisitorId(date = new Date()) {
  const { year, month, day } = getKolkataParts(date);
  const dateStamp = `${year}${month}${day}`;
  const counterKey = `visitor_${dateStamp}`;

  const doc = await Counter.findOneAndUpdate(
    { key: counterKey },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );

  const padded = String(doc.seq).padStart(4, '0');
  return `AT-${dateStamp}-${padded}`;
}
