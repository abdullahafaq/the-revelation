import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionCookie, sessionFromTokens } from '@/lib/auth/session';
import type { Note } from '@/lib/progress/types';

const SECRET = 'a-session-secret-of-reasonable-length';
const ORIGIN = 'https://quranrevelation.org';
const URL_ = `${ORIGIN}/api/user/notes`;

vi.mock('@/lib/auth/env', () => ({ sessionSecret: async () => SECRET }));

const qf = vi.hoisted(() => ({
  noteForVerse: vi.fn<(token: string, key: string) => Promise<{ id: string; note: Note } | null>>(),
  latestNote: vi.fn<(token: string) => Promise<Note | null>>(),
  saveNote: vi.fn<(token: string, key: string, text: string) => Promise<Note>>(),
  createNote: vi.fn<(token: string, key: string, text: string) => Promise<Note>>(),
  deleteNote: vi.fn<(token: string, key: string) => Promise<void>>(),
}));
vi.mock('@/lib/qf/user', () => qf);

const { GET, POST, PUT, DELETE, dynamic } = await import('./route.ts');

const NOTE: Note = { key: '68:4', text: 'a thought', updatedAt: '2026-12-10T08:00:00.000Z' };

async function signedIn(): Promise<string> {
  const now = Date.now();
  const session = sessionFromTokens(
    { accessToken: 'at-1', expiresIn: 3600, refreshToken: 'rt-1', idToken: null, scope: 'openid' },
    { sub: 'user-1', firstName: null },
    now,
  );
  return (await sessionCookie(session, true, now)).split(';')[0] ?? '';
}

async function read(query: string): Promise<Response> {
  return GET(new Request(`${URL_}${query}`, { headers: { cookie: await signedIn() } }));
}

async function write(method: 'POST' | 'PUT' | 'DELETE', query: string, body?: unknown): Promise<Request> {
  return new Request(`${URL_}${query}`, {
    method,
    headers: { cookie: await signedIn(), origin: ORIGIN, 'content-type': 'application/json' },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

beforeEach(() => {
  for (const mock of Object.values(qf)) mock.mockReset();
  qf.noteForVerse.mockResolvedValue({ id: 'n1', note: NOTE });
  qf.latestNote.mockResolvedValue(NOTE);
  qf.saveNote.mockResolvedValue(NOTE);
  qf.createNote.mockResolvedValue(NOTE);
  qf.deleteNote.mockResolvedValue(undefined);
});

describe('/api/user/notes', () => {
  it('is never cached', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('reads the note on a verse, without QF’s id', async () => {
    const response = await read('?key=68%3A4');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ note: NOTE });
    expect(qf.noteForVerse).toHaveBeenCalledWith('at-1', '68:4');
  });

  it('answers null when the verse has no note', async () => {
    qf.noteForVerse.mockResolvedValue(null);
    expect(await (await read('?key=68%3A4')).json()).toEqual({ note: null });
  });

  it('reads the latest note', async () => {
    expect(await (await read('?latest=1')).json()).toEqual({ note: NOTE });
    qf.latestNote.mockResolvedValue(null);
    expect(await (await read('?latest=1')).json()).toEqual({ note: null });
  });

  it('answers a missing or bad verse key with 400 and no QF call', async () => {
    for (const query of ['', '?key=', '?key=115%3A1', '?latest=yes']) {
      expect((await read(query)).status).toBe(400);
    }
    expect((await PUT(await write('PUT', '', { key: '1:8', text: 'a thought' }))).status).toBe(400);
    expect((await DELETE(await write('DELETE', '?key=nope'))).status).toBe(400);
    expect(qf.noteForVerse).not.toHaveBeenCalled();
    expect(qf.latestNote).not.toHaveBeenCalled();
    expect(qf.saveNote).not.toHaveBeenCalled();
    expect(qf.deleteNote).not.toHaveBeenCalled();
  });

  it('saves a note, trimmed, and answers it', async () => {
    const response = await PUT(await write('PUT', '', { key: '68:4', text: '  a thought \n' }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(qf.saveNote).toHaveBeenCalledWith('at-1', '68:4', 'a thought');
    expect(await response.json()).toEqual({ note: NOTE });
  });

  it('answers a 5-character note with 400 and no QF call', async () => {
    const response = await PUT(await write('PUT', '', { key: '68:4', text: '12345' }));
    expect(response.status).toBe(400);
    expect(qf.saveNote).not.toHaveBeenCalled();
  });

  it('appends a new note, trimmed, without touching the one on the verse', async () => {
    const response = await POST(await write('POST', '', { key: '068:004', text: '  a thought \n' }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(qf.createNote).toHaveBeenCalledWith('at-1', '68:4', 'a thought');
    expect(qf.saveNote).not.toHaveBeenCalled();
    expect(qf.noteForVerse).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ note: NOTE });
  });

  it('answers a short note or a bad key on append with 400 and no QF call', async () => {
    expect((await POST(await write('POST', '', { key: '68:4', text: ' 12345 ' }))).status).toBe(400);
    expect((await POST(await write('POST', '', { key: '115:1', text: 'a thought' }))).status).toBe(400);
    expect(qf.createNote).not.toHaveBeenCalled();
  });

  it('refuses an append from another origin with 403 and no QF call', async () => {
    const request = new Request(URL_, {
      method: 'POST',
      headers: {
        cookie: await signedIn(),
        origin: 'https://evil.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ key: '68:4', text: 'a thought' }),
    });
    expect((await POST(request)).status).toBe(403);
    expect(qf.createNote).not.toHaveBeenCalled();
  });

  it('deletes a note with an empty 204', async () => {
    const response = await DELETE(await write('DELETE', '?key=2%3A255-257'));
    expect(response.status).toBe(204);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(qf.deleteNote).toHaveBeenCalledWith('at-1', '2:255-257');
  });
});
