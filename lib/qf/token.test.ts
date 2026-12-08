import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'secret-value';

function tokenReply(token = 'tok', expiresIn = 3600): Response {
  return new Response(JSON.stringify({ access_token: token, expires_in: expiresIn }), { status: 200 });
}

/** Fresh modules for each test, so the in-memory token cache starts empty. */
async function load() {
  vi.resetModules();
  const env = await import('./env.ts');
  env.setQfCredentials({ clientId: 'client', clientSecret: SECRET });
  return import('./token.ts');
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ now: 0 });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('getToken', () => {
  it('asks QF with Basic auth and our scopes', async () => {
    fetchMock.mockResolvedValue(tokenReply());
    const { getToken } = await load();
    expect(await getToken()).toBe('tok');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('https://oauth2.quran.foundation/oauth2/token');
    expect(new Headers(init?.headers).get('authorization')).toBe(`Basic ${btoa(`client:${SECRET}`)}`);
    const body = new URLSearchParams(String(init?.body));
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('scope')).toContain('content.quran.read');
  });

  it('reuses the token until five minutes before it expires', async () => {
    fetchMock.mockResolvedValueOnce(tokenReply('first')).mockResolvedValueOnce(tokenReply('second'));
    const { getToken } = await load();
    expect(await getToken()).toBe('first');
    vi.setSystemTime(3600_000 - 5 * 60_000 - 1);
    expect(await getToken()).toBe('first');
    vi.setSystemTime(3600_000 - 5 * 60_000 + 1);
    expect(await getToken()).toBe('second');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares one request between concurrent callers', async () => {
    fetchMock.mockResolvedValue(tokenReply());
    const { getToken } = await load();
    const tokens = await Promise.all(Array.from({ length: 5 }, () => getToken()));
    expect(new Set(tokens)).toEqual(new Set(['tok']));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks again after a failure, and never puts secrets in the error', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(`bad ${SECRET}`, { status: 401 }))
      .mockResolvedValueOnce(tokenReply());
    const { getToken } = await load();
    const error = await getToken().catch((e: unknown) => e);
    expect(error).toMatchObject({ name: 'QfError', kind: 'auth', status: 401 });
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(await getToken()).toBe('tok');
  });

  it('forgets a rejected token, but not one that already replaced it', async () => {
    fetchMock.mockResolvedValueOnce(tokenReply('first')).mockResolvedValueOnce(tokenReply('second'));
    const { getToken, invalidateToken } = await load();
    await getToken();
    invalidateToken('first');
    expect(await getToken()).toBe('second');
    invalidateToken('first');
    expect(await getToken()).toBe('second');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects every waiting caller when the shared request fails, then clears it', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(tokenReply());
    const { getToken } = await load();
    const results = await Promise.allSettled([getToken(), getToken(), getToken()]);
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await getToken()).toBe('tok');
  });

  it('gives up on a request that never settles', async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(tokenReply());
    const { getToken } = await load();
    const stuck = getToken().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await stuck).toMatchObject({ kind: 'timeout' });
    expect(await getToken()).toBe('tok');
  });
});
