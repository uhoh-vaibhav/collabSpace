import { Schema, model } from 'mongoose';

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    previousHash: { type: String, index: true },
    userAgent: { type: String, trim: true, default: '' },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

sessionSchema.index({ userId: 1, expiresAt: 1 });

export const Session = model('Session', sessionSchema);
