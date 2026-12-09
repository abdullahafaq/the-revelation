import 'server-only';
import { z } from 'zod';
import { seal, unseal } from './crypto.ts';
import { sessionSecret } from './env.ts';
import { AuthError, refreshTokens, type TokenSet } from './tokens.ts';

const COOKIE = 'rv_session';
/** QF doesn't say how long a refresh token lasts; it is 30 days from issue. */
const REFRESH_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60_000;

const sessionSchema = z.object({
  v: z.literal(1),
  sub: z.string().min(1),
  firstName: z.string().nullable(),
  at: z.string().min(1),
  atExp: z.number(),
  rt: z.string().min(1).nullable(),
  rtExp: z.number(),
  scope: z.string(),
});

/** Everything the server keeps for a signed-in reader, sealed in `rv_session`. Times are ms epochs. */
export type Session = z.infer<typeof sessionSchema>;

/** Without a refresh token (no `offline_access`), the session ends with the access token. */
export function sessionFromTokens(
  set: TokenSet,
  idClaims: { sub: string; firstName: string | null },
  now: number,
): Session {
  const atExp = now + set.expiresIn * 1000;
  return {
    v: 1,
    sub: idClaims.sub,
    firstName: idClaims.firstName,
    at: set.accessToken,
    atExp,
    rt: set.refreshToken,
    rtExp: set.refreshToken ? now + REFRESH_TOKEN_LIFETIME_MS : atExp,
    scope: set.scope,
  };
}

export function needsRefresh(s: Session, now: number, marginMs: number): boolean {
  return s.atExp - now < marginMs;
}

function cookieFrom(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

/**
 * A missing, tampered, foreign or expired cookie reads as no session. Only a missing
 * `SESSION_SECRET` throws, and only when there is a cookie to read.
 */
export async function readSession(request: Request): Promise<Session | null> {
  const value = cookieFrom(request, COOKIE);
  if (!value) return null;
  return unseal(value, await sessionSecret(), 'session', sessionSchema);
}

function attributes(maxAge: number, secure: boolean): string {
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** The full `Set-Cookie` value. The cookie, and the sealed payload's `exp`, end with the refresh token. */
export async function sessionCookie(s: Session, secure: boolean, now: number = Date.now()): Promise<string> {
  const sealed = await seal({ ...s, exp: s.rtExp }, await sessionSecret(), 'session');
  const maxAge = Math.max(0, Math.floor((s.rtExp - now) / 1000));
  return `${COOKIE}=${sealed}; ${attributes(maxAge, secure)}`;
}

export function clearSessionCookie(secure: boolean): string {
  return `${COOKIE}=; ${attributes(0, secure)}`;
}

/**
 * The session with an access token good for at least `marginMs`, refreshing it at QF if not. QF
 * rotates refresh tokens, so the new one replaces the old; if QF sends none, the old one is kept.
 * Each call makes its own request: nothing pending is shared between requests (D-038).
 */
export async function freshSession(
  s: Session,
  now: number,
  marginMs: number,
): Promise<{ session: Session; refreshed: boolean }> {
  if (!needsRefresh(s, now, marginMs)) return { session: s, refreshed: false };
  if (!s.rt) throw new AuthError('invalid_grant', 'session');
  const set = await refreshTokens(s.rt);
  return {
    session: {
      ...s,
      at: set.accessToken,
      atExp: now + set.expiresIn * 1000,
      rt: set.refreshToken ?? s.rt,
      rtExp: set.refreshToken ? now + REFRESH_TOKEN_LIFETIME_MS : s.rtExp,
      scope: set.scope || s.scope,
    },
    refreshed: true,
  };
}
