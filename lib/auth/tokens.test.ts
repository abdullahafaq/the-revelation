import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setQfCredentials } from '../qf/env';
import { AuthError, exchangeCode, refreshTokens, revokeToken } from './tokens';

const SECRET = 'client-secret-value';
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const tokenBody = {
  access_token: 'at-1',
  token_type: 'bearer',
  expires_in: 3600,
  scope: 'openid offline_access bookmark',
  refresh_token: 'rt-1',
  id_token: 'id-1',
};

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call] ?? [];
  return {
    url: String(url),
    authorization: new Headers(init?.headers).get('authorization'),
    form: new URLSearchParams(String(init?.body)),
  };
}

beforeEach(() => {
  setQfCredentials({ clientId: 'client', clientSecret: SECRET });
  vi.stubEnv('QF_AUTH_ORIGIN', '');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('exchangeCode', () => {
  it('sends Basic auth and the authorization-code form, and returns the token set', async () => {
    fetchMock.mockResolvedValue(json(tokenBody));
    const set = await exchangeCode({
      code: 'the-code',
      verifier: 'the-verifier',
      redirectUri: 'https://x/callback',
    });
    const { url, authorization, form } = sent();
    expect(url).toBe('https://oauth2.quran.foundation/oauth2/token');
    expect(authorization).toBe(`Basic ${btoa(`client:${SECRET}`)}`);
    expect(Object.fromEntries(form)).toEqual({
      grant_type: 'authorization_code',
      code: 'the-code',
      redirect_uri: 'https://x/callback',
      code_verifier: 'the-verifier',
    });
    expect(set).toEqual({
      accessToken: 'at-1',
      expiresIn: 3600,
      refreshToken: 'rt-1',
      idToken: 'id-1',
      scope: 'openid offline_access bookmark',
    });
  });

  it('reads a missing refresh token and id token as null', async () => {
    fetchMock.mockResolvedValue(json({ access_token: 'at', expires_in: 3600, scope: 'openid' }));
    const set = await exchangeCode({ code: 'c', verifier: 'v', redirectUri: 'https://x/callback' });
    expect(set.refreshToken).toBeNull();
    expect(set.idToken).toBeNull();
  });
});

describe('refreshTokens', () => {
  it('sends the refresh-token grant', async () => {
    fetchMock.mockResolvedValue(json({ ...tokenBody, id_token: undefined, refresh_token: 'rt-2' }));
    const set = await refreshTokens('rt-1');
    const { authorization, form } = sent();
    expect(authorization).toBe(`Basic ${btoa(`client:${SECRET}`)}`);
    expect(Object.fromEntries(form)).toEqual({ grant_type: 'refresh_token', refresh_token: 'rt-1' });
    expect(set.refreshToken).toBe('rt-2');
  });

  it("turns QF's invalid_grant into AuthError('invalid_grant')", async () => {
    fetchMock.mockResolvedValue(json({ error: 'invalid_grant' }, 400));
    const error = await refreshTokens('rt-old').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect(error).toMatchObject({ kind: 'invalid_grant', status: 400 });
  });

  it.each([
    ['a 5xx', () => fetchMock.mockResolvedValue(new Response('down', { status: 503 }))],
    ['another 4xx error', () => fetchMock.mockResolvedValue(json({ error: 'invalid_client' }, 401))],
    ['a network failure', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    [
      'a timeout',
      () => fetchMock.mockRejectedValue(Object.assign(new Error('timed out'), { name: 'TimeoutError' })),
    ],
  ])("turns %s into AuthError('upstream')", async (_, arrange) => {
    arrange();
    await expect(refreshTokens('rt')).rejects.toMatchObject({ name: 'AuthError', kind: 'upstream' });
  });

  it("turns a timeout while reading the body into AuthError('upstream'), not 'parse'", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(Object.assign(new Error('timed out'), { name: 'TimeoutError' }));
      },
    });
    fetchMock.mockResolvedValue(new Response(body, { status: 200 }));
    await expect(refreshTokens('rt')).rejects.toMatchObject({ name: 'AuthError', kind: 'upstream' });
  });

  it("turns a timeout while reading a 400 body into AuthError('upstream')", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(Object.assign(new Error('timed out'), { name: 'TimeoutError' }));
      },
    });
    fetchMock.mockResolvedValue(new Response(body, { status: 400 }));
    await expect(refreshTokens('rt')).rejects.toMatchObject({ kind: 'upstream', status: 400 });
  });

  it("turns a response without access_token into AuthError('parse')", async () => {
    fetchMock.mockResolvedValue(json({ ...tokenBody, access_token: undefined }));
    await expect(refreshTokens('rt')).rejects.toMatchObject({ kind: 'parse' });
  });

  it('never puts a token or the secret in the error message', async () => {
    fetchMock.mockResolvedValue(json({ error: 'invalid_grant', error_description: 'rt-secret-value' }, 400));
    const error = (await refreshTokens('rt-secret-value').catch((e: unknown) => e)) as Error;
    expect(error.message).not.toContain('rt-secret-value');
    expect(error.message).not.toContain(SECRET);
  });
});

describe('revokeToken', () => {
  it('posts the refresh token to the revoke endpoint with Basic auth', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    await revokeToken('rt-1');
    const { url, authorization, form } = sent();
    expect(url).toBe('https://oauth2.quran.foundation/oauth2/revoke');
    expect(authorization).toBe(`Basic ${btoa(`client:${SECRET}`)}`);
    expect(form.get('token')).toBe('rt-1');
  });

  it("throws AuthError('upstream') when QF refuses", async () => {
    fetchMock.mockResolvedValue(new Response('no', { status: 500 }));
    await expect(revokeToken('rt-1')).rejects.toMatchObject({ kind: 'upstream' });
  });
});
