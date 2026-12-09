import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadJwks } from './jwks';
import { AuthError } from './tokens';

const fetchMock = vi.fn<typeof fetch>();
const key = { kty: 'RSA', kid: 'k1', n: 'abc', e: 'AQAB', use: 'sig' };

beforeEach(() => {
  vi.stubEnv('QF_AUTH_ORIGIN', '');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('loadJwks', () => {
  it('fetches QF’s JWKS with a timeout and returns its keys', async () => {
    fetchMock.mockResolvedValue(Response.json({ keys: [key] }));
    await expect(loadJwks()).resolves.toEqual([key]);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('https://oauth2.quran.foundation/.well-known/jwks.json');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('rejects with an upstream AuthError when QF is down, answers an error or sends no key set', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 503 }));
    fetchMock.mockResolvedValueOnce(Response.json({ nothing: true }));
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 200 }));
    for (let i = 0; i < 4; i++) {
      await expect(loadJwks()).rejects.toMatchObject({ name: AuthError.name, kind: 'upstream' });
    }
  });
});
