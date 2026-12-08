import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const schema = z.object({ ok: z.boolean() });
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

let apiReplies: Array<Response | Error> = [];
let tokenReplies: Array<Response | Error> = [];
let tokenCalls = 0;
const apiRequests: RequestInit[] = [];

const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
  if (String(input).startsWith('https://oauth2.')) {
    tokenCalls++;
    const queued = tokenReplies.shift();
    if (queued instanceof Error) throw queued;
    return queued ?? json({ access_token: `tok-${tokenCalls}`, expires_in: 3600 });
  }
  apiRequests.push(init ?? {});
  const reply = apiReplies.shift();
  if (!reply) throw new Error('no reply queued');
  if (reply instanceof Error) throw reply;
  return reply;
});

async function load() {
  vi.resetModules();
  const env = await import('./env.ts');
  env.setQfCredentials({ clientId: 'client', clientSecret: 'secret' });
  return import('./http.ts');
}

/** Runs a call while letting its backoff timers elapse. */
async function settle<T>(promise: Promise<T>): Promise<T | unknown> {
  const caught = promise.catch((error: unknown) => error);
  await vi.runAllTimersAsync();
  return caught;
}

beforeEach(() => {
  apiReplies = [];
  tokenReplies = [];
  tokenCalls = 0;
  apiRequests.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('qfGet', () => {
  it('sends the token and client id, and parses the reply', async () => {
    apiReplies = [json({ ok: true, extra: 1 })];
    const { qfGet } = await load();
    expect(await qfGet('/content/api/v4/x', { a: 1, skip: undefined }, schema)).toEqual({ ok: true });
    const headers = new Headers(apiRequests[0]?.headers);
    expect(headers.get('x-auth-token')).toBe('tok-1');
    expect(headers.get('x-client-id')).toBe('client');
    const url = String(fetchMock.mock.calls.at(-1)?.[0]);
    expect(url).toBe('https://apis.quran.foundation/content/api/v4/x?a=1');
  });

  it('retries rate limits and server errors with backoff', async () => {
    apiReplies = [json({}, 429, { 'retry-after': '1' }), json({}, 503), json({ ok: true })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toEqual({ ok: true });
    expect(apiRequests).toHaveLength(3);
  });

  it('gives up after three attempts', async () => {
    apiReplies = [json({}, 500), json({}, 502), json({}, 500)];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'server', status: 500 });
    expect(apiRequests).toHaveLength(3);
  });

  it('makes only as many attempts as asked', async () => {
    apiReplies = [json({}, 503), json({ ok: true })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema, { attempts: 1 }))).toMatchObject({
      kind: 'server',
      status: 503,
    });
    expect(apiRequests).toHaveLength(1);
  });

  it('does not retry client errors', async () => {
    apiReplies = [json({}, 404)];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'not_found', status: 404 });
    expect(apiRequests).toHaveLength(1);
  });

  it('refreshes the token once on a 401', async () => {
    apiReplies = [json({}, 401), json({ ok: true })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toEqual({ ok: true });
    expect(tokenCalls).toBe(2);
    expect(new Headers(apiRequests[1]?.headers).get('x-auth-token')).toBe('tok-2');
  });

  it('reports a second 401 instead of looping', async () => {
    apiReplies = [json({}, 401), json({}, 401)];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'auth' });
  });

  it('retries timeouts, then reports them', async () => {
    const timeout = () => new DOMException('timed out', 'TimeoutError');
    apiReplies = [timeout(), timeout(), timeout()];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'timeout' });
    expect(apiRequests).toHaveLength(3);
  });

  it('reports an unexpected shape by path, without the values', async () => {
    apiReplies = [json({ ok: 'private words' })];
    const { qfGet } = await load();
    const error = await settle(qfGet('/x', {}, schema));
    expect(error).toMatchObject({ kind: 'parse' });
    expect((error as Error).message).toContain('ok');
    expect((error as Error).message).not.toContain('private words');
  });

  it('waits as long as Retry-After asks', async () => {
    apiReplies = [json({}, 429, { 'retry-after': '2' }), json({ ok: true })];
    const { qfGet } = await load();
    const call = qfGet('/x', {}, schema);
    await vi.advanceTimersByTimeAsync(1900);
    expect(apiRequests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(await call).toEqual({ ok: true });
  });

  it('retries network errors, then reports them', async () => {
    apiReplies = [
      new TypeError('fetch failed'),
      new TypeError('fetch failed'),
      new TypeError('fetch failed'),
    ];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'network' });
  });

  it('does not count the 401 refresh as an attempt', async () => {
    apiReplies = [json({}, 401), json({}, 500), json({}, 500), json({ ok: true })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toEqual({ ok: true });
    expect(apiRequests).toHaveLength(4);
  });

  it('retries a failing token request too', async () => {
    tokenReplies = [json({}, 503)];
    apiReplies = [json({ ok: true })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toEqual({ ok: true });
    expect(tokenCalls).toBe(2);
  });

  it('reports a body that is not JSON as a parse error', async () => {
    apiReplies = [new Response('<html>', { status: 200 })];
    const { qfGet } = await load();
    expect(await settle(qfGet('/x', {}, schema))).toMatchObject({ kind: 'parse' });
    expect(apiRequests).toHaveLength(1);
  });
});
