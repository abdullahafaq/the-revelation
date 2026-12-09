import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountKey } from '@/lib/auth/account';
import { readSession, sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import type { TokenSet } from '@/lib/auth/tokens';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const { refreshTokens } = vi.hoisted(() => ({
  refreshTokens: vi.fn<(refreshToken: string) => Promise<TokenSet>>(),
}));
vi.mock('@/lib/auth/tokens', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/auth/tokens')>()),
  refreshTokens,
}));

const { AuthError } = await import('@/lib/auth/tokens');
const { GET, dynamic } = await import('./route.ts');

/** A session cookie whose access token has `minutesLeft` to run. */
async function cookieWith(minutesLeft: number, firstName: string | null = 'Abdullah'): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    {
      accessToken: 'at-1',
      expiresIn: minutesLeft * 60,
      refreshToken: 'rt-1',
      idToken: null,
      scope: 'openid',
    },
    { sub: 'user-1', firstName },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

function me(cookie?: string): Promise<Response> {
  return GET(new Request(`${ORIGIN}/api/auth/me`, { headers: cookie ? { cookie } : {} }));
}

beforeEach(() => {
  refreshTokens.mockReset();
  refreshTokens.mockResolvedValue({
    accessToken: 'at-2',
    expiresIn: 3600,
    refreshToken: 'rt-2',
    idToken: null,
    scope: 'openid',
  });
});

describe('GET /api/auth/me', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('is signed out without a cookie', async () => {
    const response = await me();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ signedIn: false });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('is signed out with a cookie it cannot read', async () => {
    expect(await (await me('rv_session=v1.AAAA.BBBB')).json()).toEqual({ signedIn: false });
  });

  it('answers a fresh session without refreshing or setting a cookie', async () => {
    const response = await me(await cookieWith(60));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      signedIn: true,
      firstName: 'Abdullah',
      account: await accountKey('user-1'),
    });
    expect(refreshTokens).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('passes a missing first name through as null', async () => {
    const body = await (await me(await cookieWith(60, null))).json();
    expect(body).toMatchObject({ signedIn: true, firstName: null });
  });

  it('refreshes with under 5 minutes left and sets the new session cookie', async () => {
    const response = await me(await cookieWith(4));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(refreshTokens).toHaveBeenCalledWith('rt-1');
    expect(await response.json()).toMatchObject({ signedIn: true });

    const [setCookie = ''] = response.headers.getSetCookie();
    expect(setCookie).toMatch(/^rv_session=v1\./);
    const session = await readSession(
      new Request(ORIGIN, { headers: { cookie: setCookie.split(';')[0] ?? '' } }),
    );
    expect(session).toMatchObject({ at: 'at-2', rt: 'rt-2' });
  });

  it('answers 401 refresh_failed on invalid_grant and leaves the cookie alone', async () => {
    refreshTokens.mockRejectedValue(new AuthError('invalid_grant', '/oauth2/token', 400));
    const response = await me(await cookieWith(4));
    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ error: 'refresh_failed' });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('stays signed in without a new cookie when QF is down and the access token is still good', async () => {
    for (const kind of ['upstream', 'parse'] as const) {
      refreshTokens.mockRejectedValueOnce(new AuthError(kind, '/oauth2/token', 503));
      const response = await me(await cookieWith(4));
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      expect(await response.json()).toEqual({
        signedIn: true,
        firstName: 'Abdullah',
        account: await accountKey('user-1'),
      });
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });

  it('answers 502 upstream without touching the cookie when QF is down and the access token has expired', async () => {
    refreshTokens.mockRejectedValue(new AuthError('upstream', '/oauth2/token'));
    const response = await me(await cookieWith(-1));
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ error: 'upstream' });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('answers anything that is not an auth failure with an uncached 500, logging its name only', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    refreshTokens.mockRejectedValue(new TypeError('bug with rt-1 in it'));
    const response = await me(await cookieWith(4));
    expect(response.status).toBe(500);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ error: 'internal' });
    expect(log).toHaveBeenCalledWith('[auth] session refresh failed', 'TypeError');
    log.mockRestore();
  });
});
