import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import type { SharedGoal } from '@/lib/goals/qf-goal';
import { QfError } from '@/lib/qf/errors';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';
const URL_ = `${ORIGIN}/api/user/goal`;

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const qf = vi.hoisted(() => ({
  findQuranGoalId: vi.fn<(token: string, timezone: string) => Promise<string | null>>(),
  saveQuranGoal: vi.fn<(token: string, timezone: string, goal: SharedGoal) => Promise<void>>(),
  deleteQuranGoal: vi.fn<(token: string, timezone: string) => Promise<void>>(),
}));
vi.mock('@/lib/qf/user', () => qf);

const { GET, PUT, DELETE, dynamic } = await import('./route.ts');

async function signedIn(): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: 3600, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: null },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

async function write(
  method: 'PUT' | 'DELETE',
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Request> {
  return new Request(URL_, {
    method,
    headers: {
      cookie: await signedIn(),
      origin: ORIGIN,
      'content-type': 'application/json',
      'x-timezone': 'Asia/Karachi',
      ...headers,
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

beforeEach(() => {
  for (const mock of Object.values(qf)) mock.mockReset();
  qf.findQuranGoalId.mockResolvedValue('g1');
  qf.saveQuranGoal.mockResolvedValue(undefined);
  qf.deleteQuranGoal.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('/api/user/goal', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('says whether the reader has a goal, without its id', async () => {
    const response = await GET(new Request(URL_, { headers: { cookie: await signedIn() } }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ hasGoal: true });

    qf.findQuranGoalId.mockResolvedValue(null);
    const none = await GET(new Request(URL_, { headers: { cookie: await signedIn() } }));
    expect(await none.json()).toEqual({ hasGoal: false });
  });

  it('saves a goal in the reader time zone', async () => {
    const response = await PUT(await write('PUT', { kind: 'months', months: 6 }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ hasGoal: true });
    expect(qf.saveQuranGoal).toHaveBeenCalledWith('at-1', 'Asia/Karachi', { kind: 'months', months: 6 });
  });

  it('refuses a write from another origin without calling QF', async () => {
    const response = await PUT(await write('PUT', { kind: 'surah' }, { origin: 'https://evil.example' }));
    expect(response.status).toBe(403);
    expect(qf.saveQuranGoal).not.toHaveBeenCalled();
  });

  it('refuses a body that is not JSON content without calling QF', async () => {
    const response = await PUT(await write('PUT', { kind: 'surah' }, { 'content-type': 'text/plain' }));
    expect(response.status).toBe(403);
    expect(qf.saveQuranGoal).not.toHaveBeenCalled();
  });

  it('refuses a month count out of range and an unknown kind', async () => {
    for (const body of [{ kind: 'months', months: 25 }, { kind: 'own' }]) {
      const response = await PUT(await write('PUT', body));
      expect(response.status).toBe(400);
    }
    expect(qf.saveQuranGoal).not.toHaveBeenCalled();
  });

  it('answers 409 goal_conflict when QF keeps refusing the goal', async () => {
    qf.saveQuranGoal.mockRejectedValue(new QfError('goal_conflict', '/goals', 409));
    const response = await PUT(await write('PUT', { kind: 'juz' }));
    expect(response.status).toBe(409);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ error: 'goal_conflict' });
  });

  it('answers 502 upstream when QF fails', async () => {
    qf.saveQuranGoal.mockRejectedValue(new QfError('server', '/goals', 503));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await PUT(await write('PUT', { kind: 'juz' }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'upstream' });
  });

  it('refuses a delete from another origin without calling QF', async () => {
    const response = await DELETE(await write('DELETE', undefined, { origin: 'https://evil.example' }));
    expect(response.status).toBe(403);
    expect(qf.deleteQuranGoal).not.toHaveBeenCalled();
  });

  it('removes the goal', async () => {
    const response = await DELETE(await write('DELETE'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hasGoal: false });
    expect(qf.deleteQuranGoal).toHaveBeenCalledWith('at-1', 'Asia/Karachi');
  });
});
