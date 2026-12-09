import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const { revokeToken } = vi.hoisted(() => ({ revokeToken: vi.fn<(refreshToken: string) => Promise<void>>() }));
vi.mock('@/lib/auth/tokens', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/auth/tokens')>()),
  revokeToken,
}));

const { AuthError } = await import('@/lib/auth/tokens');
const { POST, dynamic } = await import('./route.ts');

async function signedInCookie(): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: 3600, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: null },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

function logout(headers: Record<string, string>): Promise<Response> {
  return POST(new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers }));
}

const sameOrigin = { origin: ORIGIN, 'content-type': 'application/json' };

beforeEach(() => {
  revokeToken.mockReset();
  revokeToken.mockResolvedValue(undefined);
});

describe('POST /api/auth/logout', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('refuses a cross-origin or origin-less request with 403, without revoking', async () => {
    const cookie = await signedInCookie();
    for (const origin of ['https://evil.com', undefined]) {
      const headers: Record<string, string> = { 'content-type': 'application/json', cookie };
      if (origin) headers.origin = origin;
      const response = await logout(headers);
      expect(response.status).toBe(403);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    expect(revokeToken).not.toHaveBeenCalled();
  });

  it('refuses a same-origin request that is not JSON with 403', async () => {
    const response = await logout({
      origin: ORIGIN,
      'content-type': 'text/plain',
      cookie: await signedInCookie(),
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'forbidden' });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(revokeToken).not.toHaveBeenCalled();
  });

  it('revokes the refresh token, clears the session cookie and answers 204', async () => {
    const response = await logout({ ...sameOrigin, cookie: await signedInCookie() });
    expect(response.status).toBe(204);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(revokeToken).toHaveBeenCalledWith('rt-1');
    const [cleared] = response.headers.getSetCookie();
    expect(cleared).toMatch(/^rv_session=;.*Path=\/.*Max-Age=0/);
  });

  it('still answers 204 and clears the cookie when revoking fails', async () => {
    revokeToken.mockRejectedValue(new AuthError('upstream', '/oauth2/revoke', 503));
    const response = await logout({ ...sameOrigin, cookie: await signedInCookie() });
    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^rv_session=;/);
  });

  it('clears the cookie without calling QF when there is no session', async () => {
    const response = await logout(sameOrigin);
    expect(response.status).toBe(204);
    expect(revokeToken).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()[0]).toMatch(/^rv_session=;/);
  });
});
