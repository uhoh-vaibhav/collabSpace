import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { HttpError } from '../../utils/http-error.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../../utils/mailer.js';
import { User } from '../users/user.model.js';
import type { GoogleUserProfile } from './oauth.google.js';
import { Session } from './session.model.js';
import { AuthToken, type AuthTokenType } from './token.model.js';

export const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const dummyHash = bcrypt.hashSync('dummy-password', 12);

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('hex');
const signAccess = (userId: string, sid: string) =>
  jwt.sign({ sub: userId, sid }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

export function toPublicUser(u: {
  id?: string;
  _id?: unknown;
  name: string;
  email: string;
  avatar?: string;
  emailVerified: boolean;
  preferences?: { theme?: string | null; timezone?: string | null } | null;
  passwordHash?: string | null;
  googleId?: string | null;
}) {
  const theme = (u.preferences?.theme as 'light' | 'dark' | 'system') ?? 'system';
  return {
    id: u.id ?? String(u._id),
    name: u.name,
    email: u.email,
    avatar: u.avatar ?? '',
    emailVerified: u.emailVerified,
    theme,
    preferences: {
      theme,
      timezone: u.preferences?.timezone ?? 'UTC',
    },
    hasPassword: Boolean(u.passwordHash),
    googleLinked: Boolean(u.googleId),
  };
}

async function createSession(userId: string, userAgent = '') {
  const refreshToken = newToken();
  const session = await Session.create({
    userId,
    tokenHash: hash(refreshToken),
    userAgent: userAgent.slice(0, 250),
    lastUsedAt: new Date(),
    expiresAt: new Date(Date.now() + REFRESH_MS),
  });
  return { refreshToken, accessToken: signAccess(userId, session.id) };
}

async function issueAuthToken(userId: string, type: AuthTokenType, ttlMs: number) {
  await AuthToken.deleteMany({ userId, type });
  const rawToken = newToken();
  await AuthToken.create({
    userId,
    type,
    tokenHash: hash(rawToken),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return rawToken;
}

async function dispatchVerificationEmail(user: { id: string; email: string; name: string }) {
  const rawToken = await issueAuthToken(user.id, 'email_verification', EMAIL_VERIFY_TTL_MS);
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;
  await sendVerificationEmail(user.email, user.name, verifyUrl);
}

export async function register(
  data: { name: string; email: string; password: string },
  userAgent = '',
) {
  if (await User.exists({ email: data.email })) {
    throw new HttpError(409, 'Email already registered');
  }
  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await User.create({ name: data.name, email: data.email, passwordHash });
  await dispatchVerificationEmail({ id: user.id, email: user.email, name: user.name });
  return { user: toPublicUser(user), ...(await createSession(user.id, userAgent)) };
}

export async function login(data: { email: string; password: string }, userAgent = '') {
  const user = await User.findOne({ email: data.email }).select('+passwordHash +googleId');
  const valid = await bcrypt.compare(data.password, user?.passwordHash ?? dummyHash);
  if (!user || !user.passwordHash || !valid) {
    throw new HttpError(401, 'Invalid email or password');
  }
  return { user: toPublicUser(user), ...(await createSession(user.id, userAgent)) };
}

export async function authenticateWithGoogle(profile: GoogleUserProfile, userAgent = '') {
  let user = await User.findOne({ googleId: profile.sub }).select('+passwordHash +googleId');

  if (!user) {
    const existingByEmail = await User.findOne({ email: profile.email }).select(
      '+passwordHash +googleId',
    );
    if (existingByEmail) {
      // Never auto-link into an unverified password account; require verified ownership first
      if (
        !profile.emailVerified ||
        (!existingByEmail.emailVerified && existingByEmail.passwordHash)
      ) {
        throw new HttpError(409, 'verify_email_before_google_link');
      }
      existingByEmail.googleId = profile.sub;
      if (!existingByEmail.avatar && profile.picture) {
        existingByEmail.avatar = profile.picture;
      }
      if (profile.emailVerified && !existingByEmail.emailVerified) {
        existingByEmail.emailVerified = true;
      }
      await existingByEmail.save();
      user = existingByEmail;
    } else {
      user = await User.create({
        name: profile.name,
        email: profile.email,
        googleId: profile.sub,
        avatar: profile.picture,
        emailVerified: profile.emailVerified,
      });
    }
  } else if (!user.avatar && profile.picture) {
    user.avatar = profile.picture;
    await user.save();
  }

  return { user: toPublicUser(user), ...(await createSession(user.id, userAgent)) };
}

export async function refresh(token: string) {
  const oldHash = hash(token);
  const refreshToken = newToken();
  // Atomic rotation: a token can be used only once
  const session = await Session.findOneAndUpdate(
    { tokenHash: oldHash, expiresAt: { $gt: new Date() } },
    { tokenHash: hash(refreshToken), previousHash: oldHash, lastUsedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!session) {
    await Session.deleteOne({ previousHash: oldHash }); // reused token: revoke
    throw new HttpError(401, 'Session expired');
  }
  const user = await User.findById(session.userId).select('+passwordHash +googleId');
  if (!user) {
    await Session.deleteOne({ _id: session._id });
    throw new HttpError(401, 'Session expired');
  }
  return {
    user: toPublicUser(user),
    refreshToken,
    accessToken: signAccess(String(session.userId), session.id),
  };
}

export async function logout(token: string) {
  await Session.deleteOne({ tokenHash: hash(token) });
}

export async function getProfile(userId: string) {
  const user = await User.findById(userId).select('+passwordHash +googleId');
  if (!user) throw new HttpError(404, 'User not found');
  return toPublicUser(user);
}

export async function updateProfile(
  userId: string,
  data: {
    name?: string;
    avatar?: string;
    theme?: 'light' | 'dark' | 'system';
    preferences?: { theme?: 'light' | 'dark' | 'system'; timezone?: string };
  },
) {
  const update: Record<string, unknown> = {};
  if (data.name !== undefined) update.name = data.name;
  if (data.avatar !== undefined) update.avatar = data.avatar;
  const resolvedTheme = data.theme ?? data.preferences?.theme;
  if (resolvedTheme !== undefined) update['preferences.theme'] = resolvedTheme;
  if (data.preferences?.timezone !== undefined) {
    update['preferences.timezone'] = data.preferences.timezone;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: update },
    { returnDocument: 'after' },
  ).select('+passwordHash +googleId');
  if (!user) throw new HttpError(404, 'User not found');
  return toPublicUser(user);
}

export async function verifyEmail(rawToken: string) {
  const record = await AuthToken.findOneAndDelete({
    tokenHash: hash(rawToken),
    type: 'email_verification',
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new HttpError(400, 'Invalid or expired verification token');

  const user = await User.findByIdAndUpdate(
    record.userId,
    { $set: { emailVerified: true } },
    { returnDocument: 'after' },
  ).select('+passwordHash +googleId');
  if (!user) throw new HttpError(404, 'User not found');

  return toPublicUser(user);
}

export async function resendVerification(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.emailVerified) return { alreadyVerified: true };

  await dispatchVerificationEmail({ id: user.id, email: user.email, name: user.name });
  return { alreadyVerified: false };
}

export async function forgotPassword(email: string) {
  const user = await User.findOne({ email });
  if (!user) return;

  const rawToken = await issueAuthToken(user.id, 'password_reset', PASSWORD_RESET_TTL_MS);
  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendPasswordResetEmail(user.email, user.name, resetUrl);
}

export async function resetPassword(rawToken: string, newPassword: string) {
  const record = await AuthToken.findOneAndDelete({
    tokenHash: hash(rawToken),
    type: 'password_reset',
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new HttpError(400, 'Invalid or expired password reset token');

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const user = await User.findByIdAndUpdate(
    record.userId,
    { $set: { passwordHash } },
    { returnDocument: 'after' },
  );
  if (!user) throw new HttpError(404, 'User not found');

  // Revoke all sessions so any compromised refresh/access tokens stop working immediately
  await Session.deleteMany({ userId: record.userId });
}

export async function changePassword(
  userId: string,
  currentSessionId: string,
  data: { currentPassword?: string; newPassword: string },
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new HttpError(404, 'User not found');

  if (user.passwordHash) {
    if (!data.currentPassword) {
      throw new HttpError(400, 'Current password is required');
    }
    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) throw new HttpError(401, 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(data.newPassword, 12);
  await user.save();
  await Session.deleteMany({ userId, _id: { $ne: currentSessionId } });
}

export async function listSessions(userId: string, currentSessionId: string) {
  const sessions = await Session.find({ userId, expiresAt: { $gt: new Date() } }).sort({
    lastUsedAt: -1,
  });
  return sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent || 'Unknown device',
    lastUsedAt: s.lastUsedAt,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    current: s.id === currentSessionId,
  }));
}

export async function revokeSession(userId: string, sessionId: string) {
  const deleted = await Session.findOneAndDelete({ _id: sessionId, userId });
  if (!deleted) throw new HttpError(404, 'Session not found');
}
