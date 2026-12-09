import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setQfCredentials } from '../qf/env';
import { USER_SCOPES } from './config';
import { seal } from './crypto';
import {
  clearSessionCookie,
  freshSession,
  needsRefresh,
  readSession,
  type Session,
  sessionCookie,
  sessionFromTokens,
} from './session';
import type { TokenSet } from './tokens';

const SECRET = 'a-session-secret-of-reasonable-length';
const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

vi.mock('./env', () => ({ sessionSecret: async () => SECRET }));

const fetchMock = vi.fn<typeof fetch>();

const set: TokenSet = {
  accessToken: 'at-1',
  expiresIn: 3600,
  refreshToken: 'rt-1',
  idToken: 'id-1',
  scope: 'openid offline_access bookmark',
};

const session = sessionFromTokens(set, { sub: 'user-1', firstName: 'Abdullah' }, NOW);

function refreshReply(body: object): Response {
  return new Response(JSON.stringify({ access_token: 'at-2', expires_in: 3600, scope: set.scope, ...body }), {
    status: 200,
  });
}

function requestWith(cookie: string): Request {
  return new Request('https://quranrevelation.org/api/auth/me', { headers: { cookie } });
}

function cookieValue(setCookie: string): string {
  return setCookie.split(';')[0] ?? '';
}

beforeEach(() => {
  setQfCredentials({ clientId: 'client', clientSecret: 'client-secret' });
  vi.stubEnv('QF_AUTH_ORIGIN', '');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('sessionFromTokens', () => {
  it('keeps the tokens and their expiries, with the refresh token good for 30 days', () => {
    expect(session).toEqual({
      v: 1,
      sub: 'user-1',
      firstName: 'Abdullah',
      at: 'at-1',
      atExp: NOW + 3600_000,
      rt: 'rt-1',
      rtExp: NOW + 30 * DAY,
      scope: set.scope,
    });
  });

  it('ends with the access token when QF gave no refresh token', () => {
    const short = sessionFromTokens({ ...set, refreshToken: null }, { sub: 'u', firstName: null }, NOW);
    expect(short.rt).toBeNull();
    expect(short.rtExp).toBe(short.atExp);
  });
});

describe('needsRefresh', () => {
  it('is true only when less than the margin is left on the access token', () => {
    expect(needsRefresh(session, session.atExp - 61_000, MINUTE)).toBe(false);
    expect(needsRefresh(session, session.atExp - 59_000, MINUTE)).toBe(true);
  });
});

describe('freshSession', () => {
  it('leaves a fresh access token alone', async () => {
    const result = await freshSession(session, NOW, MINUTE);
    expect(result).toEqual({ session, refreshed: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes a stale one and stores the new, rotated refresh token', async () => {
    fetchMock.mockResolvedValue(refreshReply({ refresh_token: 'rt-2' }));
    const later = session.atExp - 30_000;
    const { session: next, refreshed } = await freshSession(session, later, MINUTE);
    expect(refreshed).toBe(true);
    expect(new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body)).get('refresh_token')).toBe('rt-1');
    expect(next).toMatchObject({ sub: 'user-1', firstName: 'Abdullah', at: 'at-2', rt: 'rt-2' });
    expect(next.atExp).toBe(later + 3600_000);
    expect(next.rtExp).toBe(later + 30 * DAY);
  });

  it('keeps the old refresh token when QF sends none', async () => {
    fetchMock.mockResolvedValue(refreshReply({}));
    const { session: next } = await freshSession(session, session.atExp, MINUTE);
    expect(next.rt).toBe('rt-1');
    expect(next.rtExp).toBe(session.rtExp);
  });

  it('makes one request per call, never sharing a pending refresh (D-038)', async () => {
    fetchMock.mockImplementation(async () => refreshReply({ refresh_token: 'rt-2' }));
    await Promise.all([
      freshSession(session, session.atExp, MINUTE),
      freshSession(session, session.atExp, MINUTE),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws an AuthError when the refresh fails', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }));
    await expect(freshSession(session, session.atExp, MINUTE)).rejects.toMatchObject({
      name: 'AuthError',
      kind: 'invalid_grant',
    });
  });

  it('throws an AuthError when a stale session has no refresh token', async () => {
    const short = sessionFromTokens({ ...set, refreshToken: null }, { sub: 'u', firstName: null }, NOW);
    await expect(freshSession(short, short.atExp, MINUTE)).rejects.toMatchObject({ name: 'AuthError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the session cookie', () => {
  // readSession checks expiry against the real clock, so these cookies are built to be live now.
  const live: Session = { ...session, rtExp: Date.now() + 30 * DAY };

  it('round-trips through readSession', async () => {
    const header = await sessionCookie(live, true);
    expect(await readSession(requestWith(`other=1; ${cookieValue(header)}; more=2`))).toEqual(live);
  });

  it('stays under 3,800 bytes with a 1,800-character access token and the longest first name', async () => {
    const big: Session = {
      ...session,
      firstName: 'n'.repeat(64),
      at: 'a'.repeat(1800),
      rt: 'r'.repeat(87),
      scope: USER_SCOPES,
    };
    const header = await sessionCookie(big, true, NOW);
    expect(new TextEncoder().encode(header).length).toBeLessThan(3800);
  });

  it('is HttpOnly, SameSite=Lax, Path=/, lives as long as the refresh token, and is Secure only when asked', async () => {
    const secure = await sessionCookie(session, true, NOW);
    const parts = secure.split('; ');
    expect(parts[0]).toMatch(/^rv_session=v1\./);
    expect(parts).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Secure']));
    expect(parts).toContain(`Max-Age=${(30 * DAY) / 1000}`);
    expect((await sessionCookie(session, false, NOW)).split('; ')).not.toContain('Secure');
  });

  it('clears with the same attributes and Max-Age=0', () => {
    const parts = clearSessionCookie(true).split('; ');
    expect(parts[0]).toBe('rv_session=');
    expect(parts).toEqual(
      expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Secure', 'Max-Age=0']),
    );
    expect(clearSessionCookie(false).split('; ')).not.toContain('Secure');
  });

  it.each([
    ['no cookie header', ''],
    ['no session cookie', 'other=1'],
    ['a tampered cookie', 'rv_session=v1.AAAA.BBBB'],
    ['garbage', 'rv_session=%%%'],
  ])('reads %s as no session', async (_, cookie) => {
    expect(await readSession(requestWith(cookie))).toBeNull();
  });

  it('reads a login cookie replayed as the session as no session', async () => {
    const foreign = await seal({ ...live, exp: live.rtExp }, SECRET, 'login');
    expect(await readSession(requestWith(`rv_session=${foreign}`))).toBeNull();
  });

  it('reads an expired session as no session', async () => {
    const now = Date.now();
    const expired: Session = { ...session, rtExp: now - 1000 };
    const header = await sessionCookie(expired, true, now - 60_000);
    expect(await readSession(requestWith(cookieValue(header)))).toBeNull();
  });
});
