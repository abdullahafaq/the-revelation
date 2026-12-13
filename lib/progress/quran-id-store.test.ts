import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalStore } from './local-store.ts';
import { NOTE_MAX } from './note-limits.ts';
import { createQuranIdStore, FoldersNeedConsent, GoalConflict, QuranIdRefusal } from './quran-id-store.ts';

interface Sent {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

type Answer = Response | Error | (() => Promise<Response>);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

/** Answers each request with the next queued answer, in order, and records what was sent. */
function fakeFetch(...answers: Answer[]) {
  const sent: Sent[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    sent.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const answer = answers.shift();
    if (!answer) throw new Error(`no answer queued for ${String(input)}`);
    if (answer instanceof Error) throw answer;
    return typeof answer === 'function' ? answer() : answer;
  });
  return { fetch, sent };
}

function deferred() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const local = () => createLocalStore(null);

afterEach(() => {
  vi.useRealTimers();
});

describe('bookmarks', () => {
  it('reads the list from the account', async () => {
    const { fetch, sent } = fakeFetch(json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect(await store.getBookmarks()).toEqual(['68:4']);
    expect(sent[0]?.url).toBe('/api/user/bookmarks');
    expect(sent[0]?.method).toBe('GET');
  });

  it('sends what the reader asked for, with no read first: a POST to add, a DELETE to remove', async () => {
    const { fetch, sent } = fakeFetch(json({ keys: ['1:1', '68:4'] }), json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect(await store.setBookmark('68:4', true)).toBe(true);
    expect(await store.setBookmark('1:1', false)).toBe(false);
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual([
      'POST /api/user/bookmarks',
      'DELETE /api/user/bookmarks?key=1%3A1',
    ]);
    expect(sent[0]?.body).toEqual({ key: '68:4' });
  });

  it('asks again for what the reader wants even if the account already has it', async () => {
    const { fetch, sent } = fakeFetch(json({ keys: ['68:4'] }), json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await store.getBookmarks();
    expect(await store.setBookmark('68:4', true)).toBe(true);
    expect(sent[1]?.method).toBe('POST');
  });

  it('sends two bookmark writes strictly one after the other', async () => {
    const first = deferred();
    const { fetch, sent } = fakeFetch(() => first.promise, json({ keys: ['68:4', '1:1'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });

    const a = store.setBookmark('68:4', true);
    const b = store.setBookmark('1:1', true);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    // The second write waits while the first is in flight.
    await new Promise((r) => setTimeout(r, 10));
    expect(sent).toHaveLength(1);

    first.resolve(json({ keys: ['68:4'] }));
    expect(await a).toBe(true);
    expect(await b).toBe(true);
    expect(sent.map((s) => s.body)).toEqual([{ key: '68:4' }, { key: '1:1' }]);
  });

  it('keeps going after a request in the queue fails', async () => {
    const { fetch } = fakeFetch(json({ error: 'upstream' }, 502), json({ keys: ['1:1'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.getBookmarks()).rejects.toThrow();
    expect(await store.getBookmarks()).toEqual(['1:1']);
  });
});

describe('writes', () => {
  it('send content-type: application/json, a DELETE with no body included', async () => {
    const { fetch, sent } = fakeFetch(
      json({ keys: [] }),
      new Response(null, { status: 204 }),
      json({ note: { key: '68:4', text: 'A reflection', updatedAt: '2026-12-01T10:00:00.000Z' } }),
      new Response(null, { status: 204 }),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await store.setBookmark('1:1', false);
    await store.saveSession({ surah: 68, ayah: 4, at: '2026-12-01T10:00:00.000Z' });
    await store.saveNote('68:4', 'A reflection');
    await store.deleteNote('68:4');

    const writes = sent.filter((s) => s.method !== 'GET');
    expect(writes.map((s) => s.method)).toEqual(['DELETE', 'POST', 'PUT', 'DELETE']);
    for (const write of writes) expect(write.headers.get('content-type')).toBe('application/json');
    expect(sent[1]?.body).toEqual({ surah: 68, ayah: 4 });
    expect(sent[2]?.body).toEqual({ key: '68:4', text: 'A reflection' });
    expect(sent[3]?.url).toBe('/api/user/notes?key=68%3A4');
  });

  it('saves a note trimmed', async () => {
    const { fetch, sent } = fakeFetch(
      json({ note: { key: '1:1', text: 'In the name', updatedAt: '2026-12-01T10:00:00.000Z' } }),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect((await store.saveNote('1:1', '  In the name  ')).text).toBe('In the name');
    expect(sent[0]?.body).toEqual({ key: '1:1', text: 'In the name' });
  });

  it('refuses a note under 6 characters without a request', async () => {
    const { fetch } = fakeFetch();
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.saveNote('1:1', '  short ')).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a note over the maximum without a request', async () => {
    const { fetch } = fakeFetch();
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.saveNote('1:1', 'a'.repeat(NOTE_MAX + 1))).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('sync writes', () => {
  it('adds a bookmark with a POST even when the list already has it, never a DELETE', async () => {
    const { fetch, sent } = fakeFetch(json({ keys: ['68:4'] }), json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await store.getBookmarks();
    await store.addBookmark('68:4');
    expect(sent[1]?.method).toBe('POST');
    expect(sent[1]?.url).toBe('/api/user/bookmarks');
    expect(sent[1]?.body).toEqual({ key: '68:4' });
    expect(sent[1]?.headers.get('content-type')).toBe('application/json');
  });

  it('appends a note with a POST, trimmed, never a PUT', async () => {
    const { fetch, sent } = fakeFetch(
      json({ note: { key: '68:4', text: 'A reflection', updatedAt: '2026-12-01T10:00:00.000Z' } }),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect((await store.appendNote('68:4', ' A reflection ')).text).toBe('A reflection');
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual(['POST /api/user/notes']);
    expect(sent[0]?.body).toEqual({ key: '68:4', text: 'A reflection' });
    expect(sent[0]?.headers.get('content-type')).toBe('application/json');
  });

  it('refuses to append a note under 6 characters without a request', async () => {
    const { fetch } = fakeFetch();
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.appendNote('1:1', ' tiny ')).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('queues sync writes behind other requests', async () => {
    const first = deferred();
    const { fetch, sent } = fakeFetch(() => first.promise, json({ keys: ['1:1'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    const read = store.getLastSession();
    const add = store.addBookmark('1:1');
    await new Promise((r) => setTimeout(r, 10));
    expect(sent).toHaveLength(1);
    first.resolve(json({ session: null }));
    await read;
    await add;
    expect(sent.map((s) => s.method)).toEqual(['GET', 'POST']);
  });
});

describe('a refusal', () => {
  it('names a 4xx about what was sent, and a note Quran ID would not keep, as a refusal of that item', async () => {
    const { fetch } = fakeFetch(json({ error: 'bad_request' }, 400), json({ error: 'not_found' }, 404));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.addBookmark('1:1')).rejects.toBeInstanceOf(QuranIdRefusal);
    await expect(store.appendNote('1:1', 'A reflection')).rejects.toBeInstanceOf(QuranIdRefusal);
    await expect(store.appendNote('1:1', ' tiny ')).rejects.toBeInstanceOf(QuranIdRefusal);
  });

  it('never names an outage, a rate limit, a refused write or a network failure as one', async () => {
    const answers = [
      json({ error: 'upstream' }, 502),
      json({ error: 'unavailable' }, 503),
      json({ error: 'rate_limited' }, 429),
      json({ error: 'forbidden' }, 403),
      new TypeError('Failed to fetch'),
    ];
    const { fetch } = fakeFetch(...answers);
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    for (const _ of answers) {
      const error = await store.addBookmark('1:1').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(QuranIdRefusal);
    }
  });
});

describe('the reading session', () => {
  const place = (ayah: number) => ({ surah: 68, ayah, at: '2026-12-01T10:00:00.000Z' });
  const sessions = (sent: Sent[]) =>
    sent.filter((s) => s.method === 'POST' && s.url === '/api/user/reading-session').map((s) => s.body);

  it('sends only the newest of the places still waiting their turn, and settles every caller', async () => {
    const first = deferred();
    const { fetch, sent } = fakeFetch(() => first.promise, json({}));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    const read = store.getBookmarks();
    const saves = [store.saveSession(place(1)), store.saveSession(place(2)), store.saveSession(place(3))];
    first.resolve(json({ keys: [] }));
    await read;
    await Promise.all(saves);
    expect(sessions(sent)).toEqual([{ surah: 68, ayah: 3 }]);
  });

  it('queues a new place behind one already being sent, rather than drop it', async () => {
    const first = deferred();
    const { fetch, sent } = fakeFetch(() => first.promise, json({}));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    const sending = store.saveSession(place(1));
    await new Promise((r) => setTimeout(r, 10));
    const next = store.saveSession(place(2));
    first.resolve(json({}));
    await Promise.all([sending, next]);
    expect(sessions(sent)).toEqual([
      { surah: 68, ayah: 1 },
      { surah: 68, ayah: 2 },
    ]);
  });
});

describe('reads', () => {
  it('reads the session, a note and the latest note from the account', async () => {
    const at = '2026-12-01T10:00:00.000Z';
    const { fetch, sent } = fakeFetch(
      json({ session: { surah: 68, ayah: 4, at } }),
      json({ note: null }),
      json({ note: { key: '2:255-257', text: 'The Throne', updatedAt: at } }),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect(await store.getLastSession()).toEqual({ surah: 68, ayah: 4, at });
    expect(await store.getNote('68:4')).toBeNull();
    expect(await store.getLatestNote()).toEqual({ key: '2:255-257', text: 'The Throne', updatedAt: at });
    expect(sent.map((s) => s.url)).toEqual([
      '/api/user/reading-session',
      '/api/user/notes?key=68%3A4',
      '/api/user/notes?latest=1',
    ]);
  });

  it('reads every note on the account, for the sync check', async () => {
    const at = '2026-12-01T10:00:00.000Z';
    const notes = [{ key: '68:4', text: 'a line of mine', updatedAt: at }];
    const { fetch, sent } = fakeFetch(json({ notes }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect(await store.getAllNotes()).toEqual(notes);
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual(['GET /api/user/notes/all']);
  });

  it('rejects an answer it cannot read', async () => {
    const { fetch } = fakeFetch(json({ keys: 'nope' }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await expect(store.getBookmarks()).rejects.toThrow();
  });

  it('keeps read surahs, moments, prefs and goal on this device', async () => {
    const { fetch, sent } = fakeFetch(json({ preferences: { reciterId: null, translationId: null } }));
    const device = local();
    const store = createQuranIdStore({ local: device, fetch, onExpired: vi.fn() });
    await store.markSurahRead(68);
    await store.markMomentSeen(68);
    const prefs = await store.setPrefs({ theme: 'night' });
    expect(prefs.theme).toBe('night');
    expect(await store.getPrefs()).toEqual(prefs);
    expect(Object.keys(await store.getReadSurahs())).toEqual(['68']);
    expect(await store.getSeenMoments()).toEqual([68]);
    expect(await store.getGoal()).toBeNull();
    await store.unmarkSurahRead(68);
    expect(await device.getReadSurahs()).toEqual({});
    // Only the account's reciter and translation are asked for.
    expect(sent.map((s) => s.url)).toEqual(['/api/user/preferences']);
  });
});

describe('reciter and translation from the account', () => {
  const account = (reciterId: number | null, translationId: number | null) =>
    json({ preferences: { reciterId, translationId } });

  it("fills in what this device hasn't chosen, asking the account once", async () => {
    const { fetch, sent } = fakeFetch(account(9, 85));
    const device = local();
    const store = createQuranIdStore({ local: device, fetch, onExpired: vi.fn() });
    expect((await store.getPrefs()).reciterId).toBe(9);
    expect((await store.getPrefs()).translationId).toBe(85);
    expect((await device.getPrefs()).reciterId).toBe(9);
    expect(sent).toHaveLength(1);
  });

  it('never overrides a choice made on this device', async () => {
    const { fetch } = fakeFetch(account(9, 85));
    const device = local();
    await device.setPrefs({ reciterId: 4 });
    const store = createQuranIdStore({ local: device, fetch, onExpired: vi.fn() });
    const prefs = await store.getPrefs();
    expect(prefs.reciterId).toBe(4);
    expect(prefs.translationId).toBe(85);
  });

  it('keeps a choice made while the account was still answering', async () => {
    const answer = deferred();
    const { fetch } = fakeFetch(() => answer.promise, new Response(null, { status: 204 }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    const reading = store.getPrefs();
    await store.setPrefs({ reciterId: 4 });
    answer.resolve(account(9, null));
    expect((await reading).reciterId).toBe(4);
  });

  it('reads the device as it is when the account call fails', async () => {
    const { fetch } = fakeFetch(json({ error: 'qf_unavailable' }, 502));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect((await store.getPrefs()).reciterId).toBeNull();
  });

  it('saves a reciter or translation chosen here to the account, and nothing else', async () => {
    const { fetch, sent } = fakeFetch(new Response(null, { status: 204 }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await store.setPrefs({ theme: 'night' });
    await store.setPrefs({ reciterId: 4, translationSize: 18 });
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.url).toBe('/api/user/preferences');
    expect(sent[0]?.body).toEqual({ reciterId: 4 });
  });

  it('does not send a return to the site default', async () => {
    const { fetch } = fakeFetch();
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    await store.setPrefs({ translationId: null });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('an expired session', () => {
  const refreshFailed = () => json({ error: 'refresh_failed' }, 401);

  it('retries once after 500 ms and carries on', async () => {
    vi.useFakeTimers();
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(refreshFailed(), json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    const result = store.getBookmarks();
    await vi.advanceTimersByTimeAsync(499);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual(['68:4']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('retries a bookmark write the same way', async () => {
    vi.useFakeTimers();
    const onExpired = vi.fn();
    const { fetch, sent } = fakeFetch(refreshFailed(), json({ keys: ['68:4'] }));
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    const result = store.setBookmark('68:4', true);
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toBe(true);
    expect(sent.map((s) => s.method)).toEqual(['POST', 'POST']);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('calls onExpired once and rejects when the retry fails too', async () => {
    vi.useFakeTimers();
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(refreshFailed(), refreshFailed());
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    const result = store.getBookmarks();
    const settled = expect(result).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(500);
    await settled;
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('signs out at once, without a retry, when there is no session', async () => {
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(json({ error: 'signed_out' }, 401));
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    await expect(store.getLastSession()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('sends nothing more once expired', async () => {
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(json({ error: 'signed_out' }, 401));
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    await expect(store.getBookmarks()).rejects.toThrow();
    await expect(store.getBookmarks()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('does not sign out on other errors or a network failure', async () => {
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(
      json({ error: 'upstream' }, 502),
      json({ error: 'forbidden' }, 403),
      new TypeError('Failed to fetch'),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    await expect(store.getBookmarks()).rejects.toThrow();
    await expect(store.getLastSession()).rejects.toThrow();
    await expect(store.getNote('1:1')).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(onExpired).not.toHaveBeenCalled();
  });
});

describe('the Quran ID goal', () => {
  const make = (...answers: Answer[]) => {
    const { fetch, sent } = fakeFetch(...answers);
    const onExpired = vi.fn();
    return { store: createQuranIdStore({ local: local(), fetch, onExpired }), sent, fetch, onExpired };
  };

  it('asks whether the account holds one', async () => {
    const { store, sent } = make(json({ hasGoal: true }));
    expect(await store.hasAccountGoal()).toBe(true);
    expect(sent[0]).toMatchObject({ url: '/api/user/goal', method: 'GET' });
  });

  it('saves with a JSON PUT', async () => {
    const { store, sent } = make(json({ hasGoal: true }));
    await store.saveAccountGoal({ kind: 'juz' });
    expect(sent[0]).toMatchObject({ url: '/api/user/goal', method: 'PUT', body: { kind: 'juz' } });
    expect(sent[0]?.headers.get('content-type')).toBe('application/json');
  });

  it('removes with a JSON DELETE', async () => {
    const { store, sent } = make(json({ hasGoal: false }));
    await store.removeAccountGoal();
    expect(sent[0]).toMatchObject({ url: '/api/user/goal', method: 'DELETE' });
    expect(sent[0]?.headers.get('content-type')).toBe('application/json');
  });

  it('starts a goal save only after the write ahead of it resolves', async () => {
    const first = deferred();
    const { store, sent } = make(() => first.promise, json({ hasGoal: true }));
    const bookmark = store.addBookmark('1:1');
    const goal = store.saveAccountGoal({ kind: 'surah' });
    await new Promise((r) => setTimeout(r, 10));
    expect(sent).toHaveLength(1);
    first.resolve(json({ keys: ['1:1'] }));
    await bookmark;
    await goal;
    expect(sent.map((s) => s.url)).toEqual(['/api/user/bookmarks', '/api/user/goal']);
  });

  it('tells a goal conflict apart from other failures, on save and on remove', async () => {
    const { store } = make(json({ error: 'goal_conflict' }, 409), json({ error: 'goal_conflict' }, 409));
    await expect(store.saveAccountGoal({ kind: 'juz' })).rejects.toBeInstanceOf(GoalConflict);
    await expect(store.removeAccountGoal()).rejects.toBeInstanceOf(GoalConflict);
  });

  it('keeps the usual behaviour for other failures', async () => {
    const { store, onExpired } = make(
      json({ error: 'upstream' }, 502),
      json({ error: 'refresh_failed' }, 401),
      json({ error: 'refresh_failed' }, 401),
    );
    const failed = await store.saveAccountGoal({ kind: 'juz' }).catch((e: unknown) => e);
    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(GoalConflict);
    vi.useFakeTimers();
    const expired = store.removeAccountGoal().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(600);
    expect(await expired).toBeInstanceOf(Error);
    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('writes the goal and juz read on this device only, with no request', async () => {
    const { store, fetch } = make();
    const goal = { kind: 'own' as const, createdAt: new Date().toISOString() };
    await store.setGoal(goal);
    expect(await store.getGoal()).toEqual(goal);
    await store.markJuzRead(5);
    expect(Object.keys(await store.getReadJuz())).toEqual(['5']);
    await store.unmarkJuzRead(5);
    expect(await store.getReadJuz()).toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('activity days', () => {
  it("asks for a range in the reader's zone and keeps only the counts the heatmap reads", async () => {
    const { fetch, sent } = fakeFetch(
      json({
        days: [
          { date: '2026-03-02', versesRead: 24, secondsRead: 417, pagesRead: 1.5 },
          { date: '2026-03-03' },
        ],
      }),
    );
    const store = createQuranIdStore({
      local: local(),
      fetch,
      onExpired: vi.fn(),
      timeZone: () => 'Asia/Karachi',
    });
    expect(await store.getActivityDays('2026-01-01', '2026-12-31')).toEqual([
      { date: '2026-03-02', versesRead: 24, secondsRead: 417 },
      { date: '2026-03-03' },
    ]);
    expect(sent[0]).toMatchObject({
      url: '/api/user/activity-days?from=2026-01-01&to=2026-12-31',
      method: 'GET',
    });
    expect(sent[0]?.headers.get('x-timezone')).toBe('Asia/Karachi');
  });
});

describe('folders', () => {
  const folder = { id: 'c1', name: 'Patience', count: 2 };

  it("lists folders with the verse's own, and files a verse in and out", async () => {
    const { fetch, sent } = fakeFetch(
      json({ folders: [folder], member: ['c1'] }),
      json({ member: [] }),
      json({ member: ['c1'] }),
    );
    const store = createQuranIdStore({ local: local(), fetch, onExpired: vi.fn() });
    expect(await store.getFolders('2:153')).toEqual({ folders: [folder], member: ['c1'] });
    expect(await store.setInFolder('c1', '2:153', false)).toEqual([]);
    expect(await store.setInFolder('c1', '2:153', true)).toEqual(['c1']);
    expect(sent.map(({ url, method, body }) => ({ url, method, body }))).toEqual([
      { url: '/api/user/collections?key=2%3A153', method: 'GET', body: undefined },
      { url: '/api/user/collections/c1/verses?key=2%3A153', method: 'DELETE', body: undefined },
      { url: '/api/user/collections/c1/verses', method: 'POST', body: { key: '2:153' } },
    ]);
  });

  it('asks the reader to sign in again when the session predates the folders permission', async () => {
    const onExpired = vi.fn();
    const { fetch } = fakeFetch(json({ error: 'needs_consent' }, 403));
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    await expect(store.getFolders()).rejects.toBeInstanceOf(FoldersNeedConsent);
    expect(onExpired).not.toHaveBeenCalled();
  });
});

describe('reading activity', () => {
  const batch = (ayahs: number[], seconds = 10) => ({ surah: 18, seconds, ayahs });
  const done = () => new Response(null, { status: 204 });
  const create = (fetch: ReturnType<typeof fakeFetch>['fetch']) =>
    createQuranIdStore({ local: local(), fetch, onExpired: vi.fn(), timeZone: () => 'Asia/Karachi' });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends one batch with the zone, and nothing for time alone', async () => {
    const { fetch, sent } = fakeFetch(done());
    const store = create(fetch);
    await store.addReading(batch([], 5));
    expect(sent).toHaveLength(0);
    await store.addReading(batch([1, 2, 3]));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ url: '/api/user/activity-days', method: 'POST' });
    expect(sent[0]?.headers.get('x-timezone')).toBe('Asia/Karachi');
    expect(sent[0]?.body).toEqual({ seconds: 15, ranges: ['18:1-3'] });
  });

  it('keeps a batch the server clearly did not save for the next send', async () => {
    const { fetch, sent } = fakeFetch(json({ error: 'not_saved' }, 503), json({}, 429), done());
    const store = create(fetch);
    await store.addReading(batch([1]));
    await store.addReading(batch([2]));
    await store.addReading(batch([], 4));
    expect(sent.map((s) => s.body)).toEqual([
      { seconds: 10, ranges: ['18:1'] },
      { seconds: 20, ranges: ['18:1-2'] },
      { seconds: 24, ranges: ['18:1-2'] },
    ]);
  });

  it('drops a batch that may have been saved, and one the server refused', async () => {
    const unknown = [
      new Error('network'),
      json({ error: 'upstream' }, 502),
      json({ error: 'unavailable' }, 503),
      json({}, 504),
      json({ error: 'bad_request' }, 400),
      json({ error: 'needs_consent' }, 403),
    ];
    for (const answer of unknown) {
      const { fetch, sent } = fakeFetch(answer, done());
      const store = create(fetch);
      await store.addReading(batch([1]));
      await store.addReading(batch([2], 3));
      expect(sent).toHaveLength(2);
      expect(sent[1]?.body).toEqual({ seconds: 3, ranges: ['18:2'] });
    }
  });

  it('waits its turn in the one queue, and takes what was added meanwhile', async () => {
    const first = deferred();
    const { fetch, sent } = fakeFetch(() => first.promise, done());
    const store = create(fetch);
    const list = store.getBookmarks();
    const one = store.addReading(batch([1]));
    const two = store.addReading(batch([2]));
    await new Promise((r) => setTimeout(r, 10));
    expect(sent).toHaveLength(1);
    first.resolve(json({ keys: [] }));
    await Promise.all([list, one, two]);
    expect(sent).toHaveLength(2);
    expect(sent[1]?.body).toEqual({ seconds: 20, ranges: ['18:1-2'] });
  });

  it('holds the batch while the device is offline', async () => {
    const { fetch, sent } = fakeFetch(done());
    const store = create(fetch);
    vi.stubGlobal('navigator', { onLine: false });
    await store.addReading(batch([1]));
    expect(sent).toHaveLength(0);
    vi.stubGlobal('navigator', { onLine: true });
    await store.addReading(batch([2]));
    expect(sent[0]?.body).toEqual({ seconds: 20, ranges: ['18:1-2'] });
  });

  it('sends nothing more once the session is gone', async () => {
    const { fetch, sent } = fakeFetch(json({ error: 'signed_out' }, 401));
    const onExpired = vi.fn();
    const store = createQuranIdStore({ local: local(), fetch, onExpired });
    await store.addReading(batch([1]));
    await store.addReading(batch([2]));
    expect(onExpired).toHaveBeenCalledOnce();
    expect(sent).toHaveLength(1);
  });
});
