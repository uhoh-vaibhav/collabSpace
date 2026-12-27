import { Schema, model } from 'mongoose';

export type AuthTokenType = 'email_verification' | 'password_reset';

const authTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['email_verification', 'password_reset'], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

authTokenSchema.index({ userId: 1, type: 1 });

export const AuthToken = model('AuthToken', authTokenSchema);
