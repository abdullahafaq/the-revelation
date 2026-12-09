import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seal } from '@/lib/auth/crypto';
import { readSession } from '@/lib/auth/session';
import type { TokenSet } from '@/lib/auth/tokens';
import { setQfCredentials } from '@/lib/qf/env';

const SECRET = 'a-session-secret-of-reasonable-length';
const NOW = Date.now();
const ORIGIN = 'https://quranrevelation.org';

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const { exchangeCode, verifyIdToken } = vi.hoisted(() => ({
  exchangeCode:
    vi.fn<(input: { code: string; verifier: string; redirectUri: string }) => Promise<TokenSet>>(),
  verifyIdToken: vi.fn<typeof import('@/lib/auth/id-token').verifyIdToken>(),
}));
vi.mock('@/lib/auth/tokens', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/auth/tokens')>()),
  exchangeCode,
}));

vi.mock('@/lib/auth/id-token', () => ({ verifyIdToken }));

const { AuthError } = await import('@/lib/auth/tokens');
const { GET, dynamic } = await import('./route.ts');

const login = { state: 'state-1', nonce: 'nonce-1', verifier: 'verifier-1', next: '/quran/68' };
const tokens: TokenSet = {
  accessToken: 'access-token-value',
  expiresIn: 3600,
  refreshToken: 'refresh-token-value',
  idToken: 'id-token-value',
  scope: 'openid offline_access bookmark',
};
const fetchMock = vi.fn<typeof fetch>();

async function loginCookie(overrides: Partial<typeof login & { exp: number }> = {}): Promise<string> {
  return `rv_login=${await seal({ ...login, exp: NOW + 600_000, ...overrides }, SECRET, 'login')}`;
}

async function call(query: string, cookie?: string): Promise<Response> {
  const headers: Record<string, string> = cookie ? { cookie } : {};
  return GET(new Request(`${ORIGIN}/callback${query}`, { headers }));
}

function cookies(response: Response): Record<string, string> {
  return Object.fromEntries(
    response.headers.getSetCookie().map((c) => {
      const name = c.slice(0, c.indexOf('='));
      return [name, c];
    }),
  );
}

function expectFailed(response: Response, next: string): void {
  expect(response.status).toBe(302);
  expect(response.headers.get('Location')).toBe(`${ORIGIN}${next}`);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  const set = cookies(response);
  expect(set.rv_session).toBeUndefined();
  expect(set.rv_flash).toMatch(/^rv_flash=failed;/);
  expect(set.rv_login).toMatch(/^rv_login=;.*Max-Age=0/);
}

beforeEach(() => {
  setQfCredentials({ clientId: 'client-1', clientSecret: 'client-secret' });
  vi.stubEnv('QF_AUTH_ORIGIN', '');
  exchangeCode.mockReset();
  exchangeCode.mockResolvedValue(tokens);
  verifyIdToken.mockReset();
  verifyIdToken.mockResolvedValue({ sub: 'user-1', firstName: 'Abdullah' });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('GET /callback', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('signs in: sets the session, clears the login cookie, flashes success and lands on next', async () => {
    const response = await call('?code=the-code&state=state-1', await loginCookie());
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(`${ORIGIN}/quran/68`);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');

    expect(exchangeCode).toHaveBeenCalledWith({
      code: 'the-code',
      verifier: 'verifier-1',
      redirectUri: `${ORIGIN}/callback`,
    });
    expect(verifyIdToken).toHaveBeenCalledWith(
      'id-token-value',
      expect.objectContaining({
        clientId: 'client-1',
        nonce: 'nonce-1',
        issuers: ['https://oauth2.quran.foundation'],
      }),
    );

    const set = cookies(response);
    expect(set.rv_login).toMatch(/^rv_login=;.*Path=\/callback.*Max-Age=0/);
    expect(set.rv_flash).toBe('rv_flash=signed-in; Path=/; Max-Age=60; SameSite=Lax; Secure');
    const sessionCookie = set.rv_session?.split(';')[0] ?? '';
    const session = await readSession(new Request(ORIGIN, { headers: { cookie: sessionCookie } }));
    expect(session).toMatchObject({ sub: 'user-1', firstName: 'Abdullah', rt: 'refresh-token-value' });
  });

  it('never puts the code or a token in the Location header', async () => {
    const response = await call('?code=the-code&state=state-1', await loginCookie());
    const location = response.headers.get('Location') ?? '';
    for (const secret of ['the-code', 'access-token-value', 'refresh-token-value', 'id-token-value']) {
      expect(location).not.toContain(secret);
    }
  });

  it('fails without a session when the state does not match', async () => {
    expectFailed(await call('?code=the-code&state=state-2', await loginCookie()), '/quran/68');
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('lands quietly on /today with no login cookie, as on a reload after signing in', async () => {
    const response = await call('?code=the-code&state=state-1');
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(`${ORIGIN}/today`);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    const set = cookies(response);
    expect(set.rv_flash).toBeUndefined();
    expect(set.rv_session).toBeUndefined();
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('fails to /today when the login cookie is expired or forged', async () => {
    expectFailed(await call('?code=the-code&state=state-1', await loginCookie({ exp: NOW - 1 })), '/today');
    expectFailed(await call('?code=the-code&state=state-1', 'rv_login=v1.AAAA.BBBB'), '/today');
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('never redirects off the site, even for a next sealed in the login cookie', async () => {
    for (const next of ['//evil.com', '/\\evil.com', '/.//evil.com']) {
      const response = await call('?code=the-code&state=state-1', await loginCookie({ next }));
      expect(new URL(response.headers.get('Location') ?? '').origin).toBe(ORIGIN);
    }
  });

  it('fails when Quran ID answers with an error such as access_denied', async () => {
    expectFailed(await call('?error=access_denied&state=state-1', await loginCookie()), '/quran/68');
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('fails when the code is missing', async () => {
    expectFailed(await call('?state=state-1', await loginCookie()), '/quran/68');
  });

  it('fails when the ID token does not verify, as with a nonce mismatch', async () => {
    verifyIdToken.mockResolvedValue(null);
    expectFailed(await call('?code=the-code&state=state-1', await loginCookie()), '/quran/68');
  });

  it('fails when the token set has no ID token', async () => {
    exchangeCode.mockResolvedValue({ ...tokens, idToken: null });
    expectFailed(await call('?code=the-code&state=state-1', await loginCookie()), '/quran/68');
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('fails when the code exchange is refused with invalid_grant', async () => {
    exchangeCode.mockRejectedValue(new AuthError('invalid_grant', '/oauth2/token', 400));
    expectFailed(await call('?code=the-code&state=state-1', await loginCookie()), '/quran/68');
  });

  it('fails when the JWKS cannot be loaded', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    verifyIdToken.mockImplementation(async (_jwt, options) => {
      await options.jwks();
      return { sub: 'user-1', firstName: null };
    });
    expectFailed(await call('?code=the-code&state=state-1', await loginCookie()), '/quran/68');
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://oauth2.quran.foundation/.well-known/jwks.json',
    );
  });

  it('logs a failure with safe fields only, never the code, a token or the message', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    exchangeCode.mockRejectedValueOnce(new AuthError('invalid_grant', '/oauth2/token', 400));
    await call('?code=the-code&state=state-1', await loginCookie());
    exchangeCode.mockRejectedValueOnce(new TypeError('boom the-code access-token-value'));
    await call('?code=the-code&state=state-1', await loginCookie());

    expect(log).toHaveBeenNthCalledWith(1, '[auth] callback failed', { kind: 'invalid_grant', status: 400 });
    expect(log).toHaveBeenNthCalledWith(2, '[auth] callback failed', 'TypeError');
    const logged = JSON.stringify(log.mock.calls);
    for (const secret of ['the-code', 'access-token-value', 'refresh-token-value', 'state-1', 'rv_login']) {
      expect(logged).not.toContain(secret);
    }
    log.mockRestore();
  });

  it('drops the Secure flag on plain-http localhost', async () => {
    const response = await GET(
      new Request('http://localhost:3000/callback?code=c&state=state-1', {
        headers: { cookie: await loginCookie() },
      }),
    );
    expect(response.headers.get('Location')).toBe('http://localhost:3000/quran/68');
    for (const cookie of response.headers.getSetCookie()) expect(cookie).not.toContain('Secure');
  });
});
