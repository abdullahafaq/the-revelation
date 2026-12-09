import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import { QfError } from '@/lib/qf/errors';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';
const URL_ = `${ORIGIN}/api/user/bookmarks`;

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const qf = vi.hoisted(() => ({
  listBookmarkKeys: vi.fn<(token: string) => Promise<{ key: string; id: string }[]>>(),
  addBookmark: vi.fn<(token: string, key: string) => Promise<void>>(),
  removeBookmark: vi.fn<(token: string, key: string) => Promise<void>>(),
}));
vi.mock('@/lib/qf/user', () => qf);

const { GET, POST, DELETE, dynamic } = await import('./route.ts');

async function signedIn(): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: 3600, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: null },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

async function write(method: 'POST' | 'DELETE', query: string, body?: unknown): Promise<Request> {
  return new Request(`${URL_}${query}`, {
    method,
    headers: { cookie: await signedIn(), origin: ORIGIN, 'content-type': 'application/json' },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

beforeEach(() => {
  for (const mock of Object.values(qf)) mock.mockReset();
  qf.listBookmarkKeys.mockResolvedValue([
    { key: '68:4', id: 'b1' },
    { key: '2:255', id: 'b2' },
  ]);
  qf.addBookmark.mockResolvedValue(undefined);
  qf.removeBookmark.mockResolvedValue(undefined);
});

describe('/api/user/bookmarks', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('lists the bookmarked verse keys', async () => {
    const response = await GET(new Request(URL_, { headers: { cookie: await signedIn() } }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ keys: ['68:4', '2:255'] });
    expect(qf.listBookmarkKeys).toHaveBeenCalledWith('at-1');
  });

  it('is signed out without a session', async () => {
    const response = await GET(new Request(URL_));
    expect(response.status).toBe(401);
    expect(qf.listBookmarkKeys).not.toHaveBeenCalled();
  });

  it('adds a bookmark and answers the keys after it', async () => {
    const response = await POST(await write('POST', '', { key: '68:4' }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(qf.addBookmark).toHaveBeenCalledWith('at-1', '68:4');
    expect(await response.json()).toEqual({ keys: ['68:4', '2:255'] });
  });

  it('sends QF the canonical key', async () => {
    await POST(await write('POST', '', { key: '068:004' }));
    expect(qf.addBookmark).toHaveBeenCalledWith('at-1', '68:4');
  });

  it('counts adding a verse that is already bookmarked as done', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const status of [400, 409, 422]) {
      qf.addBookmark.mockRejectedValueOnce(new QfError('bad_request', '/bookmarks', status));
      const response = await POST(await write('POST', '', { key: '68:4' }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ keys: ['68:4', '2:255'] });
    }
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('answers a refused add of a verse that is still not bookmarked with 502', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    qf.addBookmark.mockRejectedValue(new QfError('bad_request', '/bookmarks', 422));
    const response = await POST(await write('POST', '', { key: '1:1' }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'upstream' });
    log.mockRestore();
  });

  it('removes a bookmark and answers the keys after it', async () => {
    const response = await DELETE(await write('DELETE', '?key=68%3A4'));
    expect(response.status).toBe(200);
    expect(qf.removeBookmark).toHaveBeenCalledWith('at-1', '68:4');
    expect(await response.json()).toEqual({ keys: ['68:4', '2:255'] });
  });

  it('answers a bad verse key with 400 and no QF call', async () => {
    for (const body of [{ key: '115:1' }, { key: '1:8' }, { key: '68:4-6' }, { key: 4 }, {}]) {
      const response = await POST(await write('POST', '', body));
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    }
    for (const query of ['', '?key=nope', '?key=68%3A4-6']) {
      expect((await DELETE(await write('DELETE', query))).status).toBe(400);
    }
    expect(qf.addBookmark).not.toHaveBeenCalled();
    expect(qf.removeBookmark).not.toHaveBeenCalled();
    expect(qf.listBookmarkKeys).not.toHaveBeenCalled();
  });

  it('refuses a cross-origin add with 403 and no QF call', async () => {
    const response = await POST(
      new Request(URL_, {
        method: 'POST',
        headers: {
          cookie: await signedIn(),
          origin: 'https://evil.example',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ key: '68:4' }),
      }),
    );
    expect(response.status).toBe(403);
    expect(qf.addBookmark).not.toHaveBeenCalled();
  });
});
