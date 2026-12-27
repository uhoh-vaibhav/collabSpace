import { describe, expect, it } from '@jest/globals';
import { registerSchema, updateProfileSchema } from '../../src/modules/auth/auth.validation.js';
import {
  createGoogleAuthChallenge,
  verifyGoogleStateCookie,
} from '../../src/modules/auth/oauth.google.js';

describe('Auth validation & Google OAuth state helpers', () => {
  it('normalizes email and validates password byte length in registerSchema', () => {
    const parsed = registerSchema.parse({
      name: '  Alex Rivera  ',
      email: '  ALEX@Example.com ',
      password: 'StrongPassword123',
    });

    expect(parsed.name).toBe('Alex Rivera');
    expect(parsed.email).toBe('alex@example.com');

    expect(() =>
      registerSchema.parse({
        name: 'A',
        email: 'bad-email',
        password: 'short',
      }),
    ).toThrow();

    // 19 * 4 bytes = 76 UTF-8 bytes (> 72 bcrypt limit)
    expect(() =>
      registerSchema.parse({
        name: 'Alex',
        email: 'alex@example.com',
        password: '🚀'.repeat(19),
      }),
    ).toThrow('Password is too long');
  });

  it('rejects non-http(s) avatar URLs in updateProfileSchema', () => {
    expect(() =>
      updateProfileSchema.parse({
        avatar: 'javascript:alert(1)',
      }),
    ).toThrow();

    const valid = updateProfileSchema.parse({
      avatar: 'https://example.com/avatar.png',
      preferences: { theme: 'dark', timezone: 'Asia/Kolkata' },
    });
    expect(valid.preferences?.theme).toBe('dark');
  });

  it('creates and verifies signed Google OAuth state cookies', () => {
    const { authorizationUrl, signedCookie } = createGoogleAuthChallenge();
    const state = new URL(authorizationUrl).searchParams.get('state') ?? undefined;

    expect(state).toBeTruthy();
    expect(verifyGoogleStateCookie(signedCookie, state)).toBeTruthy();
    expect(verifyGoogleStateCookie(signedCookie, 'wrong-state')).toBeNull();
    expect(verifyGoogleStateCookie(`${signedCookie}tamper`, state)).toBeNull();
  });
});
