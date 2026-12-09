import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { codeChallenge, unseal } from '@/lib/auth/crypto';
import { setQfCredentials } from '@/lib/qf/env';

const SECRET = 'a-session-secret-of-reasonable-length';
const { sessionSecret } = vi.hoisted(() => ({ sessionSecret: vi.fn<() => Promise<string>>() }));
vi.mock('@/lib/auth/env', () => ({ sessionSecret }));

const { GET, dynamic } = await import('./route.ts');

const loginSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  next: z.string(),
  exp: z.number(),
});

const call = (query = '', origin = 'https://quranrevelation.org') =>
  GET(new Request(`${origin}/api/auth/login${query}`));

function loginCookie(response: Response): string {
  const cookie = response.headers.getSetCookie().find((c) => c.startsWith('rv_login='));
  if (!cookie) throw new Error('no rv_login cookie');
  return cookie;
}

async function sealedLogin(response: Response) {
  const value = loginCookie(response).split(';')[0]?.slice('rv_login='.length);
  return unseal(value, SECRET, 'login', loginSchema);
}

beforeEach(() => {
  setQfCredentials({ clientId: 'client-1', clientSecret: 'client-secret' });
  vi.stubEnv('QF_AUTH_ORIGIN', '');
  sessionSecret.mockReset();
  sessionSecret.mockResolvedValue(SECRET);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/auth/login', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('redirects to the authorize page with every OAuth and PKCE parameter', async () => {
    const response = await call('?next=/quran/68');
    expect(response.status).toBe(302);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');

    const location = new URL(response.headers.get('Location') ?? '');
    expect(`${location.origin}${location.pathname}`).toBe('https://oauth2.quran.com/oauth2/auth');
    const params = location.searchParams;
    expect(params.get('response_type')).toBe('code');
    expect(params.get('client_id')).toBe('client-1');
    expect(params.get('redirect_uri')).toBe('https://quranrevelation.org/callback');
    expect(params.get('scope')).toContain('openid');
    expect(params.get('code_challenge_method')).toBe('S256');

    const login = await sealedLogin(response);
    expect(login).not.toBeNull();
    expect(params.get('state')).toBe(login?.state);
    expect(params.get('nonce')).toBe(login?.nonce);
    expect(params.get('code_challenge')).toBe(await codeChallenge(login?.verifier ?? ''));
    expect(location.search).not.toContain(login?.verifier ?? 'missing');
    expect(login?.next).toBe('/quran/68');
  });

  it('builds the redirect URI from the request origin', async () => {
    const response = await call('', 'http://localhost:3000');
    const location = new URL(response.headers.get('Location') ?? '');
    expect(location.searchParams.get('redirect_uri')).toBe('http://localhost:3000/callback');
    expect(loginCookie(response)).not.toContain('Secure');
  });

  it('sets a short-lived, HttpOnly, Lax login cookie scoped to /callback', async () => {
    const cookie = loginCookie(await call());
    expect(cookie).toContain('Path=/callback');
    expect(cookie).toContain('Max-Age=600');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
  });

  it('makes fresh state, nonce and verifier on every call', async () => {
    const a = await sealedLogin(await call());
    const b = await sealedLogin(await call());
    expect(a?.state).not.toBe(b?.state);
    expect(a?.nonce).not.toBe(b?.nonce);
    expect(a?.verifier).not.toBe(b?.verifier);
  });

  it('lands on /today when next is missing or leaves the site', async () => {
    for (const query of ['', '?next=//evil.com', '?next=https://evil.com']) {
      expect((await sealedLogin(await call(query)))?.next).toBe('/today');
    }
  });

  it('answers 503 without naming the secret when SESSION_SECRET is missing', async () => {
    sessionSecret.mockRejectedValue(new Error('SESSION_SECRET is not set'));
    const response = await call();
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Location')).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.text()).not.toMatch(/SESSION_SECRET|secret/i);
  });
});
