import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { QfError, shapeIssues } from '@/lib/qf/errors';
import { readSession, sessionCookie, sessionFromTokens } from './session.ts';
import type { TokenSet } from './tokens.ts';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';
const URL_ = `${ORIGIN}/api/user/bookmarks`;

const { sessionSecret, refreshTokens } = vi.hoisted(() => ({
  sessionSecret: vi.fn<() => Promise<string>>(),
  refreshTokens: vi.fn<(refreshToken: string) => Promise<TokenSet>>(),
}));
vi.mock('@/lib/auth/env', () => ({ sessionSecret }));
vi.mock('@/lib/auth/tokens', async (importActual) => ({
  ...(await importActual<typeof import('./tokens.ts')>()),
  refreshTokens,
}));

const { AuthError } = await import('./tokens.ts');
const { withUser } = await import('./with-user.ts');

type Handler = (token: string, tz: string) => Promise<Response>;
const handler = vi.fn<Handler>();

/** A session cookie whose access token has `secondsLeft` to run. */
async function cookieWith(secondsLeft: number): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: secondsLeft, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: 'Abdullah' },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

function request(init: { method?: string; headers?: Record<string, string> } = {}): Request {
  return new Request(URL_, { method: init.method ?? 'GET', headers: init.headers ?? {} });
}

const jsonWrite = { origin: ORIGIN, 'content-type': 'application/json' };

function expectNoStore(response: Response): void {
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
}

beforeEach(() => {
  sessionSecret.mockReset();
  sessionSecret.mockResolvedValue(SECRET);
  refreshTokens.mockReset();
  refreshTokens.mockResolvedValue({
    accessToken: 'at-2',
    expiresIn: 3600,
    refreshToken: 'rt-2',
    idToken: null,
    scope: 'openid',
  });
  handler.mockReset();
  handler.mockResolvedValue(Response.json({ ok: true }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('withUser', () => {
  it('answers 401 signed_out without a session, and never calls the handler', async () => {
    for (const cookie of [undefined, 'rv_session=v1.AAAA.BBBB']) {
      const response = await withUser(request({ headers: cookie ? { cookie } : {} }), handler);
      expect(response.status).toBe(401);
      expectNoStore(response);
      expect(await response.json()).toEqual({ error: 'signed_out' });
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it('answers 503 unavailable when the session secret is missing', async () => {
    const cookie = await cookieWith(3600);
    sessionSecret.mockRejectedValue(new Error('SESSION_SECRET is not set'));
    const response = await withUser(request({ headers: { cookie } }), handler);
    expect(response.status).toBe(503);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'unavailable' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('refuses a cross-origin write with a 403, before any refresh or QF call', async () => {
    const cookie = await cookieWith(10);
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const response = await withUser(
        request({
          method,
          headers: { cookie, origin: 'https://evil.example', 'content-type': 'application/json' },
        }),
        handler,
      );
      expect(response.status).toBe(403);
      expectNoStore(response);
      expect(await response.json()).toEqual({ error: 'forbidden' });
    }
    expect(refreshTokens).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it('refuses a same-origin write that is not JSON with a 403', async () => {
    const cookie = await cookieWith(3600);
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', '']) {
      const headers: Record<string, string> = { cookie, origin: ORIGIN };
      if (type) headers['content-type'] = type;
      const response = await withUser(request({ method: 'POST', headers }), handler);
      expect(response.status).toBe(403);
      expectNoStore(response);
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it('passes a same-origin JSON write through', async () => {
    const cookie = await cookieWith(3600);
    const response = await withUser(request({ method: 'POST', headers: { cookie, ...jsonWrite } }), handler);
    expect(response.status).toBe(200);
    expect(handler).toHaveBeenCalledWith('at-1', 'UTC');
  });

  it('calls the handler with the current token when it has over a minute left, setting no cookie', async () => {
    const cookie = await cookieWith(120);
    handler.mockResolvedValue(
      Response.json({ keys: [] }, { headers: { 'Cache-Control': 'public, max-age=60' } }),
    );
    const response = await withUser(request({ headers: { cookie } }), handler);
    expect(response.status).toBe(200);
    expectNoStore(response);
    expect(await response.json()).toEqual({ keys: [] });
    expect(refreshTokens).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('keeps the status and empty body of a 204', async () => {
    handler.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
    expect(response.status).toBe(204);
    expectNoStore(response);
    expect(await response.text()).toBe('');
  });

  it('refreshes a token with under a minute left, hands the handler the new one and sets the cookie', async () => {
    const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
    expect(response.status).toBe(200);
    expectNoStore(response);
    expect(refreshTokens).toHaveBeenCalledWith('rt-1');
    expect(handler).toHaveBeenCalledWith('at-2', 'UTC');

    const [setCookie = ''] = response.headers.getSetCookie();
    expect(setCookie).toMatch(/^rv_session=v1\./);
    const session = await readSession(
      new Request(ORIGIN, { headers: { cookie: setCookie.split(';')[0] ?? '' } }),
    );
    expect(session).toMatchObject({ at: 'at-2', rt: 'rt-2' });
  });

  it('answers 401 refresh_failed on invalid_grant, leaving the cookie alone', async () => {
    refreshTokens.mockRejectedValue(new AuthError('invalid_grant', '/oauth2/token', 400));
    const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
    expect(response.status).toBe(401);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'refresh_failed' });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(handler).not.toHaveBeenCalled();
  });

  it('uses the current token without a new cookie when QF is down and the token is still good', async () => {
    for (const kind of ['upstream', 'parse'] as const) {
      refreshTokens.mockRejectedValueOnce(new AuthError(kind, '/oauth2/token', 503));
      const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
      expect(response.status).toBe(200);
      expectNoStore(response);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    expect(handler).toHaveBeenNthCalledWith(1, 'at-1', 'UTC');
    expect(handler).toHaveBeenNthCalledWith(2, 'at-1', 'UTC');
  });

  it('answers 502 upstream without touching the cookie when QF is down and the token has expired', async () => {
    refreshTokens.mockRejectedValue(new AuthError('upstream', '/oauth2/token'));
    const response = await withUser(request({ headers: { cookie: await cookieWith(-1) } }), handler);
    expect(response.status).toBe(502);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'upstream' });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(handler).not.toHaveBeenCalled();
  });

  it('answers a QF 401 on the user call with 401 refresh_failed, leaving the cookie alone', async () => {
    handler.mockRejectedValue(new QfError('auth', '/bookmarks', 401));
    const response = await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
    expect(response.status).toBe(401);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'refresh_failed' });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('answers any other QF failure with 502 upstream', async () => {
    for (const kind of ['server', 'timeout', 'network', 'parse', 'not_found', 'bad_request'] as const) {
      handler.mockRejectedValueOnce(new QfError(kind, '/bookmarks'));
      const response = await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
      expect(response.status).toBe(502);
      expectNoStore(response);
      expect(await response.json()).toEqual({ error: 'upstream' });
    }
  });

  describe('a QF body that breaks its schema', () => {
    const body = { data: { hasGoal: 'secret-value', progress: 'another-secret' } };
    const schema = z.object({ data: z.object({ hasGoal: z.boolean(), progress: z.number().nullish() }) });
    const parseError = () => {
      const result = schema.safeParse(body);
      if (result.success) throw new Error('expected the body to fail');
      return new QfError('parse', '/goals/get-todays-plan', 200, undefined, shapeIssues(result.error.issues));
    };
    const logged = () => JSON.stringify(vi.mocked(console.error).mock.calls);

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('logs where and how it broke in development, never a value from the body', async () => {
      vi.stubEnv('NODE_ENV', 'development');
      handler.mockRejectedValue(parseError());
      const response = await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
      expect(response.status).toBe(502);
      expect(logged()).toContain('data.hasGoal: invalid_type');
      expect(logged()).toContain('data.progress: invalid_type');
      expect(logged()).not.toMatch(/secret-value|another-secret/);
    });

    it('logs only kind, status and path in production', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      handler.mockRejectedValue(parseError());
      await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
      expect(console.error).toHaveBeenCalledWith('[user] QF call failed', {
        kind: 'parse',
        status: 200,
        path: '/goals/get-todays-plan',
      });
    });
  });

  it('keeps a rotated session even when the QF call after the refresh fails', async () => {
    handler.mockRejectedValue(new QfError('server', '/bookmarks', 503));
    const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
    expect(response.status).toBe(502);
    const [setCookie = ''] = response.headers.getSetCookie();
    const session = await readSession(
      new Request(ORIGIN, { headers: { cookie: setCookie.split(';')[0] ?? '' } }),
    );
    expect(session).toMatchObject({ rt: 'rt-2' });
  });

  it('answers a failure that is not QF’s with an uncached 500, logging its name only', async () => {
    handler.mockRejectedValue(new TypeError('bug with at-1 in it'));
    const response = await withUser(request({ headers: { cookie: await cookieWith(3600) } }), handler);
    expect(response.status).toBe(500);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'internal' });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(console.error).toHaveBeenCalledWith('[auth] user request failed', 'TypeError');
  });

  it('keeps a rotated session when the handler fails after the refresh', async () => {
    handler.mockRejectedValue(new Error('QF_CLIENT_ID is not set'));
    const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
    expect(response.status).toBe(500);
    expectNoStore(response);
    const [setCookie = ''] = response.headers.getSetCookie();
    const session = await readSession(
      new Request(ORIGIN, { headers: { cookie: setCookie.split(';')[0] ?? '' } }),
    );
    expect(session).toMatchObject({ at: 'at-2', rt: 'rt-2' });
  });

  it('answers a refresh that fails for a reason other than QF with an uncached 500', async () => {
    refreshTokens.mockRejectedValue(new TypeError('bug'));
    const response = await withUser(request({ headers: { cookie: await cookieWith(30) } }), handler);
    expect(response.status).toBe(500);
    expectNoStore(response);
    expect(await response.json()).toEqual({ error: 'internal' });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(handler).not.toHaveBeenCalled();
  });

  it('hands the handler the reader’s time zone from x-timezone', async () => {
    const cookie = await cookieWith(3600);
    await withUser(request({ headers: { cookie, 'x-timezone': 'Europe/London' } }), handler);
    await withUser(request({ headers: { cookie, 'x-timezone': 'Not/AZone' } }), handler);
    expect(handler).toHaveBeenNthCalledWith(1, 'at-1', 'Europe/London');
    expect(handler).toHaveBeenNthCalledWith(2, 'at-1', 'UTC');
  });
});
