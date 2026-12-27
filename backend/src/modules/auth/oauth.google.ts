import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env, isGoogleOAuthConfigured } from '../../config/env.js';

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
}

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  exp: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;

function signState(data: string): string {
  return createHmac('sha256', env.JWT_ACCESS_SECRET).update(data).digest('base64url');
}

export function createGoogleAuthChallenge() {
  if (!isGoogleOAuthConfigured()) {
    throw new Error('Google OAuth is not configured');
  }

  const state = randomBytes(24).toString('hex');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

  const payload: OAuthStatePayload = {
    state,
    codeVerifier,
    exp: Date.now() + STATE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signedCookie = `${encoded}.${signState(encoded)}`;

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: env.GOOGLE_CALLBACK_URL!,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  return {
    authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    signedCookie,
  };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function verifyGoogleStateCookie(
  signedCookie: string | undefined,
  returnedState: string | undefined,
): string | null {
  if (!signedCookie || !returnedState) return null;
  const dotIdx = signedCookie.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = signedCookie.slice(0, dotIdx);
  const sig = signedCookie.slice(dotIdx + 1);
  if (!safeEqual(sig, signState(encoded))) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<OAuthStatePayload>;
    if (!parsed.state || !parsed.codeVerifier || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (!safeEqual(parsed.state, returnedState)) return null;
    return parsed.codeVerifier;
  } catch {
    return null;
  }
}

export const googleOAuthClient = {
  async exchangeCodeForProfile(code: string, codeVerifier: string): Promise<GoogleUserProfile> {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: env.GOOGLE_CALLBACK_URL!,
        grant_type: 'authorization_code',
        code,
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      throw new Error('Failed to exchange Google authorization code');
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error('Missing Google access token');
    }

    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      throw new Error('Failed to retrieve Google user profile');
    }

    const profile = (await userRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email) {
      throw new Error('Incomplete Google user profile');
    }

    return {
      sub: profile.sub,
      email: profile.email.trim().toLowerCase(),
      emailVerified: Boolean(profile.email_verified),
      name: (profile.name?.trim() || profile.email.split('@')[0] || 'CollabSpace User').slice(
        0,
        60,
      ),
      picture: profile.picture ?? '',
    };
  },
};
