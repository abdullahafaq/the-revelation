import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import { QfError } from '@/lib/qf/errors';

const ORIGIN = 'https://quranrevelation.org';
const URL_ = `${ORIGIN}/api/user/activity-days`;

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => 'a-session-secret-of-reasonable-length' }));

type Batch = { seconds: number; ranges: string[] };
const qf = vi.hoisted(() => ({
  activityDays: vi.fn(),
  addReadingActivity: vi.fn<(token: string, timezone: string, batch: Batch) => Promise<void>>(),
}));
vi.mock('@/lib/qf/user', () => qf);

const { POST } = await import('./route.ts');

async function post(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: 3600, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: null },
    now,
  );
  const cookie = (await sessionCookie(session, true, now)).split(';')[0] ?? '';
  return POST(
    new Request(URL_, {
      method: 'POST',
      headers: {
        cookie,
        origin: ORIGIN,
        'content-type': 'application/json',
        'x-timezone': 'Asia/Karachi',
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

const BATCH = { seconds: 30, ranges: ['18:1-10'] };
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  qf.addReadingActivity.mockReset();
  qf.addReadingActivity.mockResolvedValue(undefined);
  log = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

describe('POST /api/user/activity-days', () => {
  it("credits the batch in the reader's zone", async () => {
    expect((await post(BATCH)).status).toBe(204);
    expect(qf.addReadingActivity).toHaveBeenCalledExactlyOnceWith('at-1', 'Asia/Karachi', BATCH);
  });

  it('sends QF nothing when signed out, from another origin, or for a bad body', async () => {
    expect((await post(BATCH, { cookie: '' })).status).toBe(401);
    expect((await post(BATCH, { origin: 'https://example.com' })).status).toBe(403);
    expect((await post({ seconds: 0, ranges: ['18:1'] })).status).toBe(400);
    expect(qf.addReadingActivity).not.toHaveBeenCalled();
  });

  it('says not_saved only when QF clearly did not save it', async () => {
    const clear = [429, 500, 502, 503].map(
      (status) => new QfError(status === 429 ? 'rate_limited' : 'server', '/activity-days', status),
    );
    for (const error of clear) {
      qf.addReadingActivity.mockRejectedValueOnce(error);
      const response = await post(BATCH);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: 'not_saved' });
    }
    const unknown = [
      new QfError('timeout', '/activity-days'),
      new QfError('network', '/activity-days'),
      new QfError('parse', '/activity-days', 200),
      new QfError('server', '/activity-days', 504),
    ];
    for (const error of unknown) {
      qf.addReadingActivity.mockRejectedValueOnce(error);
      expect(await (await post(BATCH)).json()).toEqual({ error: 'upstream' });
    }
  });

  it('never logs what was read', async () => {
    qf.addReadingActivity.mockRejectedValueOnce(new QfError('server', '/activity-days', 500));
    await post(BATCH);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/18:|at-1/);
  });
});
