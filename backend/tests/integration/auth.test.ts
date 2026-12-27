import { afterEach, describe, expect, it, jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { googleOAuthClient } from '../../src/modules/auth/oauth.google.js';
import { User } from '../../src/modules/users/user.model.js';
import { getTestOutbox } from '../../src/utils/mailer.js';

function extractQueryToken(text: string): string {
  const match = text.match(/token=([a-f0-9]+)/i);
  if (!match?.[1]) throw new Error(`No token found in email body:\n${text}`);
  return match[1];
}

function cookieHeader(res: request.Response): string {
  const raw = res.headers['set-cookie'];
  if (!raw) return '';
  return (Array.isArray(raw) ? raw : [raw]).map((c) => c.split(';')[0]).join('; ');
}

describe('Milestone 1 Auth & Foundation Integration Tests', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns ok for health and reports google provider availability', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ success: true, status: 'ok' });

    const providers = await request(app).get('/api/v1/auth/providers');
    expect(providers.status).toBe(200);
    expect(providers.body.data).toEqual({ google: true });
  });

  it('registers a user, sends verification email, rejects duplicates, and returns safe user fields', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Vaibhav Sahu',
      email: 'Vaibhav@Example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user).toMatchObject({
      name: 'Vaibhav Sahu',
      email: 'vaibhav@example.com',
      emailVerified: false,
      preferences: { theme: 'system', timezone: 'UTC' },
      hasPassword: true,
      googleLinked: false,
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(cookieHeader(res)).toContain('refreshToken=');
    expect(getTestOutbox()).toHaveLength(1);

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Another Name',
      email: 'vaibhav@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);

    const invalid = await request(app).post('/api/v1/auth/register').send({
      name: 'V',
      email: 'not-an-email',
      password: 'short',
    });
    expect(invalid.status).toBe(400);
  });

  it('logs in valid users and rejects invalid credentials', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'Password123!',
    });

    const ok = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'Password123!',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accessToken).toBeTruthy();

    const wrongPass = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword!',
    });
    expect(wrongPass.status).toBe(401);

    const unknown = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });
    expect(unknown.status).toBe(401);
  });

  it('rejects unauthenticated and expired access tokens on protected endpoints', async () => {
    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);

    const workspacesNoToken = await request(app).get('/api/v1/workspaces');
    expect(workspacesNoToken.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', sid: '507f1f77bcf86cd799439012' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 },
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
  });

  it('rotates refresh tokens, revokes session on reuse, and blocks access immediately on logout', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: 'Password123!',
    });
    const firstAccess = reg.body.data.accessToken as string;
    const firstCookie = cookieHeader(reg);

    // Refresh works once and rotates cookie
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(refreshed.status).toBe(200);
    const secondAccess = refreshed.body.data.accessToken as string;
    const secondCookie = cookieHeader(refreshed);
    expect(secondCookie).not.toBe(firstCookie);

    // Reusing the old refresh token fails AND revokes the session
    const reused = await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookie);
    expect(reused.status).toBe(401);

    const meAfterReuse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${secondAccess}`);
    expect(meAfterReuse.status).toBe(401);

    // Fresh login -> logout -> immediate rejection of unexpired access token
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'taylor@example.com',
      password: 'Password123!',
    });
    const activeToken = login.body.data.accessToken as string;
    const activeCookie = cookieHeader(login);

    const logout = await request(app).post('/api/v1/auth/logout').set('Cookie', activeCookie);
    expect(logout.status).toBe(204);

    const meAfterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${activeToken}`);
    expect(meAfterLogout.status).toBe(401);

    // Original unused token check (sanity)
    expect(firstAccess).toBeTruthy();
  });

  it('verifies email with single-use token and supports resend verification', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Sam',
      email: 'sam@example.com',
      password: 'Password123!',
    });
    const accessToken = reg.body.data.accessToken as string;

    const resend = await request(app)
      .post('/api/v1/auth/resend-verification')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(resend.status).toBe(200);
    expect(resend.body.data.alreadyVerified).toBe(false);

    const latestEmail = getTestOutbox().at(-1)!;
    const token = extractQueryToken(latestEmail.text);

    const verify = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(verify.status).toBe(200);
    expect(verify.body.data.user.emailVerified).toBe(true);

    // Single-use: second attempt fails
    const verifyAgain = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(verifyAgain.status).toBe(400);
  });

  it('supports forgot-password without email enumeration and revokes sessions on password reset', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Jordan',
      email: 'jordan@example.com',
      password: 'OldPassword123!',
    });
    const oldAccess = reg.body.data.accessToken as string;

    const unknownReset = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'doesnotexist@example.com' });
    expect(unknownReset.status).toBe(200);

    const knownReset = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'jordan@example.com' });
    expect(knownReset.status).toBe(200);
    expect(unknownReset.body.message).toBe(knownReset.body.message);

    const resetMail = getTestOutbox().find((m) => m.subject.includes('Reset your CollabSpace'));
    expect(resetMail).toBeTruthy();
    const resetToken = extractQueryToken(resetMail!.text);

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'NewPassword123!',
    });
    expect(resetRes.status).toBe(200);

    // Previous access token was revoked
    const oldMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldAccess}`);
    expect(oldMe.status).toBe(401);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'OldPassword123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'NewPassword123!',
    });
    expect(newLogin.status).toBe(200);

    // Token cannot be reused
    const reuseReset = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'AnotherPassword123!',
    });
    expect(reuseReset.status).toBe(400);
  });

  it('persists profile updates including theme preferences and manages sessions', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Priya',
      email: 'priya@example.com',
      password: 'Password123!',
    });
    const token = reg.body.data.accessToken as string;

    const patch = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Priya Nair',
        preferences: { theme: 'dark', timezone: 'Asia/Kolkata' },
      });
    expect(patch.status).toBe(200);
    expect(patch.body.data.user.preferences).toEqual({
      theme: 'dark',
      timezone: 'Asia/Kolkata',
    });

    const sessionsRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token}`);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(1);
    expect(sessionsRes.body.data.sessions[0].current).toBe(true);
  });

  it('handles Google OAuth callback, creates user, and protects unverified password accounts from unsafe linking', async () => {
    jest.spyOn(googleOAuthClient, 'exchangeCodeForProfile').mockResolvedValue({
      sub: 'google-sub-123',
      email: 'googleuser@example.com',
      emailVerified: true,
      name: 'Google User',
      picture: 'https://example.com/photo.png',
    });

    // Step 1: start OAuth flow to get valid signed state cookie
    const start = await request(app).get('/api/v1/auth/google');
    expect(start.status).toBe(302);
    const authUrl = new URL(start.headers.location);
    const state = authUrl.searchParams.get('state')!;
    const oauthCookie = cookieHeader(start);

    // Tampered state should redirect with error
    const badCallback = await request(app)
      .get(`/api/v1/auth/google/callback?code=abc&state=tampered`)
      .set('Cookie', oauthCookie);
    expect(badCallback.status).toBe(302);
    expect(badCallback.headers.location).toContain('error=invalid_oauth_state');

    // Valid callback creates user and sets refreshToken cookie
    const callback = await request(app)
      .get(`/api/v1/auth/google/callback?code=valid-code&state=${state}`)
      .set('Cookie', oauthCookie);
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toBe('http://localhost:5173/auth/callback');
    const refreshCookie = cookieHeader(callback);
    expect(refreshCookie).toContain('refreshToken=');

    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.user).toMatchObject({
      email: 'googleuser@example.com',
      emailVerified: true,
      hasPassword: false,
      googleLinked: true,
    });

    // Unsafe linking check: unverified email/password user must not be silently linked
    await User.create({
      name: 'Victim',
      email: 'victim@example.com',
      passwordHash: '$2b$12$dummy',
      emailVerified: false,
    });
    jest.spyOn(googleOAuthClient, 'exchangeCodeForProfile').mockResolvedValue({
      sub: 'google-sub-999',
      email: 'victim@example.com',
      emailVerified: true,
      name: 'Victim',
      picture: '',
    });

    const start2 = await request(app).get('/api/v1/auth/google');
    const state2 = new URL(start2.headers.location).searchParams.get('state')!;
    const blocked = await request(app)
      .get(`/api/v1/auth/google/callback?code=abc&state=${state2}`)
      .set('Cookie', cookieHeader(start2));
    expect(blocked.status).toBe(302);
    expect(blocked.headers.location).toContain('error=verify_email_before_google_link');
  });
});
