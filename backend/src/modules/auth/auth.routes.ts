import { Router, type CookieOptions, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env, isGoogleOAuthConfigured } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../utils/http-error.js';
import * as service from './auth.service.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from './auth.validation.js';
import {
  createGoogleAuthChallenge,
  googleOAuthClient,
  verifyGoogleStateCookie,
} from './oauth.google.js';

const prod = env.NODE_ENV === 'production';
const refreshCookie: CookieOptions = {
  httpOnly: true,
  secure: prod,
  sameSite: prod ? 'none' : 'lax',
  path: '/api/v1/auth',
};

const oauthStateCookie: CookieOptions = {
  httpOnly: true,
  secure: prod,
  sameSite: 'lax',
  path: '/api/v1/auth/google',
  maxAge: 10 * 60 * 1000,
};

const skipInTests = () => env.NODE_ENV === 'test';
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skip: skipInTests });
const sensitiveLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skip: skipInTests });

// CSRF guard for cookie-based routes
const checkOrigin: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers;
  if (origin && origin !== new URL(env.CLIENT_URL).origin) {
    throw new HttpError(403, 'Forbidden origin');
  }
  next();
};

function sendAuthResponse(
  res: Response,
  status: number,
  { refreshToken, ...data }: { refreshToken: string; [key: string]: unknown },
) {
  res.cookie('refreshToken', refreshToken, { ...refreshCookie, maxAge: service.REFRESH_MS });
  res.status(status).json({ success: true, data });
}

export const authRouter = Router();

authRouter.get('/providers', (_req, res) => {
  res.json({ success: true, data: { google: isGoogleOAuthConfigured() } });
});

authRouter.post('/register', authLimiter, async (req, res) => {
  const body = registerSchema.parse(req.body);
  const result = await service.register(body, req.get('user-agent') ?? '');
  sendAuthResponse(res, 201, result);
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const result = await service.login(body, req.get('user-agent') ?? '');
  sendAuthResponse(res, 200, result);
});

authRouter.get('/google', (_req, res) => {
  if (!isGoogleOAuthConfigured()) {
    res.redirect(`${env.CLIENT_URL}/login?error=google_not_configured`);
    return;
  }
  const { authorizationUrl, signedCookie } = createGoogleAuthChallenge();
  res.cookie('oauth_state', signedCookie, oauthStateCookie);
  res.redirect(authorizationUrl);
});

authRouter.get('/google/callback', async (req, res) => {
  const rawStateCookie = req.cookies.oauth_state as string | undefined;
  res.clearCookie('oauth_state', { ...oauthStateCookie, maxAge: undefined });

  if (!isGoogleOAuthConfigured()) {
    res.redirect(`${env.CLIENT_URL}/login?error=google_not_configured`);
    return;
  }
  if (typeof req.query.error === 'string') {
    res.redirect(`${env.CLIENT_URL}/login?error=google_access_denied`);
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : undefined;
  const state = typeof req.query.state === 'string' ? req.query.state : undefined;
  const codeVerifier = verifyGoogleStateCookie(rawStateCookie, state);

  if (!code || !codeVerifier) {
    res.redirect(`${env.CLIENT_URL}/login?error=invalid_oauth_state`);
    return;
  }

  try {
    const profile = await googleOAuthClient.exchangeCodeForProfile(code, codeVerifier);
    const { refreshToken } = await service.authenticateWithGoogle(
      profile,
      req.get('user-agent') ?? '',
    );
    res.cookie('refreshToken', refreshToken, { ...refreshCookie, maxAge: service.REFRESH_MS });
    res.redirect(`${env.CLIENT_URL}/auth/callback`);
  } catch (err) {
    const codeMsg = err instanceof HttpError ? err.message : 'google_auth_failed';
    res.redirect(`${env.CLIENT_URL}/login?error=${encodeURIComponent(codeMsg)}`);
  }
});

authRouter.post('/refresh', checkOrigin, async (req, res) => {
  const token = req.cookies.refreshToken as string | undefined;
  if (!token) throw new HttpError(401, 'Session expired');
  sendAuthResponse(res, 200, await service.refresh(token));
});

authRouter.post('/logout', checkOrigin, async (req, res) => {
  const token = req.cookies.refreshToken as string | undefined;
  if (token) await service.logout(token);
  res.clearCookie('refreshToken', refreshCookie).status(204).end();
});

authRouter.post('/verify-email', sensitiveLimiter, async (req, res) => {
  const { token } = verifyEmailSchema.parse(req.body);
  const user = await service.verifyEmail(token);
  res.json({ success: true, data: { user } });
});

authRouter.post('/resend-verification', requireAuth, sensitiveLimiter, async (_req, res) => {
  const result = await service.resendVerification(res.locals.userId);
  res.json({ success: true, data: result });
});

authRouter.post('/forgot-password', sensitiveLimiter, async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  await service.forgotPassword(email);
  res.json({
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent.',
  });
});

authRouter.post('/reset-password', sensitiveLimiter, async (req, res) => {
  const { token, password } = resetPasswordSchema.parse(req.body);
  await service.resetPassword(token, password);
  res.clearCookie('refreshToken', refreshCookie).json({
    success: true,
    message: 'Password has been reset. Please log in with your new password.',
  });
});

authRouter.get('/me', requireAuth, async (_req, res) => {
  const user = await service.getProfile(res.locals.userId);
  res.json({ success: true, data: { user } });
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const body = updateProfileSchema.parse(req.body);
  const user = await service.updateProfile(res.locals.userId, body);
  res.json({ success: true, data: { user } });
});

authRouter.post('/change-password', requireAuth, async (req, res) => {
  const body = changePasswordSchema.parse(req.body);
  await service.changePassword(res.locals.userId, res.locals.sessionId, body);
  res.json({ success: true, message: 'Password updated successfully.' });
});

authRouter.get('/sessions', requireAuth, async (_req, res) => {
  const sessions = await service.listSessions(res.locals.userId, res.locals.sessionId);
  res.json({ success: true, data: { sessions } });
});

authRouter.delete('/sessions/:sid', requireAuth, async (req, res) => {
  const sid = String(req.params.sid);
  await service.revokeSession(res.locals.userId, sid);
  if (sid === res.locals.sessionId) {
    res.clearCookie('refreshToken', refreshCookie);
  }
  res.status(204).end();
});
