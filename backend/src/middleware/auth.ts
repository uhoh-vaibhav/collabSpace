import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Session } from '../modules/auth/session.model.js';
import { HttpError } from '../utils/http-error.js';

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Authentication required');
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  if (!payload.sub || !payload.sid) throw new HttpError(401, 'Invalid or expired token');
  // Makes logout and session revocation take effect immediately
  const active = await Session.exists({ _id: payload.sid, expiresAt: { $gt: new Date() } });
  if (!active) throw new HttpError(401, 'Session revoked');
  res.locals.userId = String(payload.sub);
  res.locals.sessionId = String(payload.sid);
  next();
};
