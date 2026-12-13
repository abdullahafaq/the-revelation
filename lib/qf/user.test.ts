import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QF_MUSHAF_ID } from '../auth/config.ts';
import type { QfError } from './errors.ts';

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/user-${name}.json`, import.meta.url), 'utf8'));
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const ok = (data: unknown = {}) => json({ success: true, data });

interface Sent {
  url: URL;
  method: string;
  headers: Headers;
  body: unknown;
}
let replies: Array<Response | Error> = [];
const sent: Sent[] = [];

const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
  sent.push({
    url: new URL(String(input)),
    method: init?.method ?? 'GET',
    headers: new Headers(init?.headers),
    body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
  });
  const reply = replies.shift();
  if (!reply) throw new Error('no reply queued');
  if (reply instanceof Error) throw reply;
  return reply;
});

async function load() {
  vi.resetModules();
  const env = await import('./env.ts');
  env.setQfCredentials({ clientId: 'client-id', clientSecret: 'secret' });
  return import('./user.ts');
}

async function settle<T>(promise: Promise<T>): Promise<T | unknown> {
  const caught = promise.catch((error: unknown) => error);
  await vi.runAllTimersAsync();
  return caught;
}
const kindOf = (error: unknown) => (error as QfError).kind;

beforeEach(() => {
  replies = [];
  sent.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('range helpers', () => {
  it('round-trips a single verse and a range inside one surah', async () => {
    const { keyToRange, rangeToKey } = await load();
    expect(keyToRange('2:255')).toBe('2:255-2:255');
    expect(rangeToKey('2:255-2:255')).toBe('2:255');
    expect(rangeToKey('2:255-2:257')).toBe('2:255-257');
    expect(keyToRange('2:255-257')).toBe('2:255-2:257');
    expect(rangeToKey(keyToRange('68:4') ?? '')).toBe('68:4');
  });

  it('drops cross-surah and malformed ranges', async () => {
    const { rangeToKey, keyToRange } = await load();
    expect(rangeToKey('2:286-3:2')).toBeNull();
    expect(rangeToKey('nonsense')).toBeNull();
    expect(rangeToKey('2:257-2:255')).toBeNull();
    expect(keyToRange('nonsense')).toBeNull();
  });
});

describe('headers', () => {
  it('sends the user token and client id, and a timezone only for goals and activity', async () => {
    replies = [json(fixture('reading-sessions')), json(fixture('goal')), json(fixture('activity-days'))];
    const { latestSession, findQuranGoalId, activityDays } = await load();
    await latestSession('user-token');
    await findQuranGoalId('user-token', 'Asia/Karachi');
    await activityDays('user-token', '2023-09-01', '2023-09-30', 'Asia/Karachi');
    const [session, goal, activity] = sent;
    expect(session?.headers.get('x-auth-token')).toBe('user-token');
    expect(session?.headers.get('x-client-id')).toBe('client-id');
    expect(session?.headers.get('x-timezone')).toBeNull();
    expect(goal?.headers.get('x-timezone')).toBe('Asia/Karachi');
    expect(activity?.headers.get('x-timezone')).toBe('Asia/Karachi');
    expect(session?.url.href).toContain('/auth/v1/reading-sessions');
  });
});

describe('bookmarks', () => {
  it('pages through every page and keeps only ayah bookmarks', async () => {
    replies = [json(fixture('bookmarks-p1')), json(fixture('bookmarks-p2'))];
    const { listBookmarkKeys } = await load();
    expect(await listBookmarkKeys('t')).toEqual([
      { key: '2:255', id: 'bm-1' },
      { key: '68:4', id: 'bm-3' },
    ]);
    expect(sent).toHaveLength(2);
    expect(sent[0]?.url.searchParams.get('mushafId')).toBe(String(QF_MUSHAF_ID));
    expect(sent[0]?.url.searchParams.get('first')).toBe('20');
    expect(sent[0]?.url.searchParams.get('after')).toBeNull();
    expect(sent[1]?.url.searchParams.get('after')).toBe('cur-b');
  });

  it('stops after 50 pages', async () => {
    const endless = { success: true, data: [], pagination: { endCursor: 'c', hasNextPage: true } };
    replies = Array.from({ length: 60 }, () => json(endless));
    const { listBookmarkKeys } = await load();
    await listBookmarkKeys('t');
    expect(sent).toHaveLength(50);
  });

  it('adds an ayah bookmark with the mushaf id', async () => {
    replies = [json(fixture('bookmark'))];
    const { addBookmark } = await load();
    await addBookmark('t', '68:4');
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.body).toEqual({ key: 68, type: 'ayah', verseNumber: 4, mushafId: QF_MUSHAF_ID });
  });

  it('removes a bookmark by looking up its id, checking its collections, and deleting it', async () => {
    replies = [json(fixture('bookmark')), ok([]), ok()];
    const { removeBookmark } = await load();
    await removeBookmark('t', '68:4');
    expect(sent[0]?.url.pathname).toBe('/auth/v1/bookmarks/bookmark');
    expect(sent[0]?.url.searchParams.get('key')).toBe('68');
    expect(sent[0]?.url.searchParams.get('verseNumber')).toBe('4');
    expect(sent[0]?.url.searchParams.get('type')).toBe('ayah');
    expect(sent[1]?.url.pathname).toBe('/auth/v1/bookmarks/collections');
    expect(sent[1]?.url.searchParams.get('includeDefault')).toBe('true');
    expect(sent[2]?.method).toBe('DELETE');
    expect(sent[2]?.url.pathname).toBe('/auth/v1/bookmarks/bm-3');
  });

  it('detaches a bookmark from Favorites and every folder before deleting it', async () => {
    replies = [json(fixture('bookmark')), ok(['__default__', 'c1']), ok(), ok(), ok()];
    const { removeBookmark } = await load();
    await removeBookmark('t', '68:4');
    expect(sent.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      'GET /auth/v1/bookmarks/bookmark',
      'GET /auth/v1/bookmarks/collections',
      'DELETE /auth/v1/collections/__default__/bookmarks',
      'DELETE /auth/v1/collections/c1/bookmarks',
      'DELETE /auth/v1/bookmarks/bm-3',
    ]);
    expect(sent[2]?.body).toEqual({ key: 68, type: 'ayah', verseNumber: 4, mushafId: QF_MUSHAF_ID });
    expect(sent[3]?.body).toEqual({ key: 68, type: 'ayah', verseNumber: 4, mushafId: QF_MUSHAF_ID });
  });

  it('counts a 404 on the final delete as removed when the last detach already dropped it', async () => {
    replies = [
      json(fixture('bookmark')),
      ok(['__default__']),
      ok(),
      json({ message: 'not found', success: false }, 404),
    ];
    const { removeBookmark } = await load();
    await expect(removeBookmark('t', '68:4')).resolves.toBeUndefined();
    expect(sent).toHaveLength(4);
  });

  it('still deletes a plain bookmark when reading its collections answers 403', async () => {
    replies = [json(fixture('bookmark')), json({ message: 'forbidden', success: false }, 403), ok()];
    const { removeBookmark } = await load();
    await expect(removeBookmark('t', '68:4')).resolves.toBeUndefined();
    expect(sent.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      'GET /auth/v1/bookmarks/bookmark',
      'GET /auth/v1/bookmarks/collections',
      'DELETE /auth/v1/bookmarks/bm-3',
    ]);
  });

  it('counts a missing bookmark as removed', async () => {
    replies = [json({ message: 'not found', success: false }, 404)];
    const { removeBookmark } = await load();
    await expect(removeBookmark('t', '68:4')).resolves.toBeUndefined();
    expect(sent).toHaveLength(1);
  });
});

describe('reading session', () => {
  it('maps the latest session to our shape', async () => {
    replies = [json(fixture('reading-sessions'))];
    const { latestSession } = await load();
    expect(await latestSession('t')).toEqual({ surah: 68, ayah: 4, at: '2023-01-21T07:28:13.023Z' });
    expect(sent[0]?.url.searchParams.get('first')).toBe('1');
  });

  it('is null for an empty history', async () => {
    replies = [json({ success: true, data: [] })];
    const { latestSession } = await load();
    expect(await latestSession('t')).toBeNull();
  });

  it('is null, not a parse error, when QF sends nulls for the chapter and verse', async () => {
    replies = [
      json({
        success: true,
        data: [{ id: 's-1', updatedAt: '2023-01-21T07:28:13.023Z', chapterNumber: null, verseNumber: null }],
      }),
    ];
    const { latestSession } = await load();
    expect(await latestSession('t')).toBeNull();
  });

  it('saves with chapterNumber and verseNumber', async () => {
    replies = [ok({ message: 'reading session created' })];
    const { saveReadingSession } = await load();
    await saveReadingSession('t', 68, 4);
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.body).toEqual({ chapterNumber: 68, verseNumber: 4 });
  });
});

describe('notes', () => {
  it('picks the newest note whose range is exactly the verse', async () => {
    replies = [json(fixture('notes-by-verse'))];
    const { noteForVerse } = await load();
    expect(await noteForVerse('t', '2:255')).toEqual({
      id: 'n-1',
      note: { key: '2:255', text: 'x<y', updatedAt: '2023-01-22T07:28:13.023Z' },
    });
    // QF refuses the read (422) when the verse is sent as a query parameter as well.
    expect(sent[0]?.url.pathname).toBe('/auth/v1/notes/by-verse/2:255');
    expect(sent[0]?.url.search).toBe('');
  });

  it('is null when no note covers exactly that verse', async () => {
    replies = [json({ success: true, data: [] })];
    const { noteForVerse } = await load();
    expect(await noteForVerse('t', '2:255')).toBeNull();
  });

  it('is null when QF answers 404 for a verse with no notes', async () => {
    replies = [json({ message: 'not found', success: false }, 404)];
    const { noteForVerse } = await load();
    expect(await noteForVerse('t', '2:255')).toBeNull();
  });

  it('saveNote PATCHes the existing note', async () => {
    replies = [json(fixture('notes-by-verse')), json(fixture('note'))];
    const { saveNote } = await load();
    const note = await saveNote('t', '2:255', 'Fresh & saved');
    expect(sent[1]?.method).toBe('PATCH');
    expect(sent[1]?.url.pathname).toBe('/auth/v1/notes/n-1');
    expect(sent[1]?.body).toEqual({ body: 'Fresh & saved' });
    expect(note).toEqual({ key: '2:255', text: 'Fresh & saved', updatedAt: '2023-01-24T07:28:13.023Z' });
  });

  it('saveNote POSTs when there is none', async () => {
    replies = [json({ success: true, data: [] }), json(fixture('note'))];
    const { saveNote } = await load();
    await saveNote('t', '2:255', 'Fresh & saved');
    expect(sent[1]?.method).toBe('POST');
    expect(sent[1]?.url.pathname).toBe('/auth/v1/notes');
    expect(sent[1]?.body).toEqual({ body: 'Fresh & saved', ranges: ['2:255-2:255'] });
  });

  it('createNote always POSTs a new note, even when the verse has one', async () => {
    replies = [json(fixture('note'))];
    const { createNote } = await load();
    const note = await createNote('t', '2:255', 'Fresh & saved');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.url.pathname).toBe('/auth/v1/notes');
    expect(sent[0]?.body).toEqual({ body: 'Fresh & saved', ranges: ['2:255-2:255'] });
    expect(note).toEqual({ key: '2:255', text: 'Fresh & saved', updatedAt: '2023-01-24T07:28:13.023Z' });
  });

  it('createNote never retries after a 5xx, which may already have created it', async () => {
    replies = [json({}, 503), json(fixture('note'))];
    const { createNote } = await load();
    expect(kindOf(await settle(createNote('t', '2:255', 'Fresh & saved')))).toBe('server');
    expect(sent).toHaveLength(1);
  });

  it('deleteNote removes the note, and does nothing when there is none', async () => {
    replies = [json(fixture('notes-by-verse')), ok(), ok()];
    const { deleteNote } = await load();
    await deleteNote('t', '2:255');
    expect(sent[1]?.method).toBe('DELETE');
    expect(sent[1]?.url.pathname).toBe('/auth/v1/notes/n-1');
    expect(sent[2]?.url.pathname).toBe('/auth/v1/notes/n-old');
    expect(sent).toHaveLength(3);

    sent.length = 0;
    replies = [json({ success: true, data: [] })];
    await deleteNote('t', '2:255');
    expect(sent).toHaveLength(1);
  });

  it('allNotes follows the cursor and drops notes without a single-surah range', async () => {
    replies = [json(fixture('notes-p1')), json(fixture('notes-p2'))];
    const { allNotes } = await load();
    expect((await allNotes('t')).map((note) => note.key)).toEqual(['2:255', '2:255-257']);
    expect(sent[1]?.url.searchParams.get('cursor')).toBe('cur-b');
  });

  it('reads a page whose optional fields and cursors are null, and still drops a note on no verse', async () => {
    replies = [json(fixture('notes-nulls'))];
    const { allNotes, latestNote } = await load();
    expect(await allNotes('t')).toEqual([
      { key: '2:255', text: 'x<y &amp; more', updatedAt: '2023-01-22T07:28:13.023Z' },
      { key: '2:255-257', text: 'A note over a range', updatedAt: '2023-01-20T07:28:13.023Z' },
    ]);
    expect(sent).toHaveLength(1);

    replies = [json(fixture('notes-nulls'))];
    expect((await latestNote('t'))?.key).toBe('2:255');
  });

  it('latestNote asks for the newest and maps a range to its key', async () => {
    replies = [json(fixture('notes-p2'))];
    const { latestNote } = await load();
    expect(await latestNote('t')).toBeNull();
    expect(sent[0]?.url.searchParams.get('sortBy')).toBe('newest');

    replies = [json(fixture('notes-p1'))];
    expect((await latestNote('t'))?.key).toBe('2:255');
  });
});

describe('saving reciter and translation', () => {
  it("writes the reciter in quran.com's own group and key", async () => {
    replies = [json({ success: true })];
    const { saveReciter } = await load();
    await saveReciter('t', 9);
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.url.pathname.endsWith('/preferences')).toBe(true);
    expect(sent[0]?.body).toEqual({ group: 'audio', key: 'reciter', value: 9 });
  });

  it('puts the translation first and keeps the rest of the list', async () => {
    replies = [json(fixture('preferences')), json({ success: true })];
    const { saveFirstTranslation } = await load();
    await saveFirstTranslation('t', 20);
    expect(sent[1]?.body).toEqual({ group: 'translations', key: 'selectedTranslations', value: [20, 131] });
  });

  it('writes nothing when the translation is already first', async () => {
    replies = [json(fixture('preferences'))];
    const { saveFirstTranslation } = await load();
    await saveFirstTranslation('t', 131);
    expect(sent).toHaveLength(1);
  });

  it('reads a group in a shape it does not know as unset', async () => {
    replies = [json({ data: { audio: { reciter: 'abc' }, translations: 'x', theme: { type: 'dark' } } })];
    const { preferences } = await load();
    expect(await preferences('t')).toEqual({
      theme: 'dark',
      readingOrder: undefined,
      reciterId: undefined,
      translationIds: undefined,
    });
  });
});

describe('goal, activity and preferences', () => {
  it('returns slim views', async () => {
    replies = [json(fixture('goal')), json(fixture('activity-days')), json(fixture('preferences'))];
    const { findQuranGoalId, activityDays, preferences } = await load();
    expect(await findQuranGoalId('t', 'UTC')).toBe('g-1');
    expect(await activityDays('t', '2023-09-01', '2023-09-30', 'UTC')).toEqual([
      { date: '2023-09-30', progress: 0.695, versesRead: 24, pagesRead: 1.5, secondsRead: 417 },
      { date: '2023-09-29', progress: 1, versesRead: 60, pagesRead: 3, secondsRead: 900 },
    ]);
    expect(sent[1]?.url.searchParams.get('type')).toBe('QURAN');
    expect(sent[1]?.url.searchParams.get('from')).toBe('2023-09-01');
    expect(await preferences('t')).toEqual({
      theme: 'sepia',
      readingOrder: 'revelation',
      reciterId: 7,
      translationIds: [131, 20],
    });
  });

  it('reads activity days whose counts are null as missing', async () => {
    replies = [json(fixture('activity-days-nulls'))];
    const { activityDays } = await load();
    expect(await activityDays('t', '2023-09-01', '2023-09-30', 'UTC')).toEqual([
      {
        date: '2023-09-30',
        progress: undefined,
        versesRead: undefined,
        pagesRead: undefined,
        secondsRead: 417,
      },
    ]);
  });
});

describe('crediting reading', () => {
  const batch = { seconds: 42, ranges: ['18:1-10', '18:12'] };

  it('sends exactly what QF asks for, with no date', async () => {
    replies = [ok()];
    const { addReadingActivity } = await load();
    await addReadingActivity('user-token', 'Asia/Karachi', batch);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.method).toBe('POST');
    expect(sent[0]?.url.pathname).toBe('/auth/v1/activity-days');
    expect(sent[0]?.url.search).toBe('');
    expect(sent[0]?.headers.get('x-auth-token')).toBe('user-token');
    expect(sent[0]?.headers.get('x-timezone')).toBe('Asia/Karachi');
    expect(sent[0]?.body).toEqual({
      type: 'QURAN',
      seconds: 42,
      ranges: ['18:1-18:10', '18:12-18:12'],
      mushafId: QF_MUSHAF_ID,
    });
  });

  it('is never sent twice, whatever QF answers', async () => {
    const { addReadingActivity } = await load();
    const timeout = Object.assign(new Error('late'), { name: 'TimeoutError' });
    for (const reply of [json({}, 429), json({}, 500), json({}, 504), timeout, new Error('reset')]) {
      sent.length = 0;
      replies = [reply, ok()];
      expect(await settle(addReadingActivity('t', 'UTC', batch))).toBeInstanceOf(Error);
      expect(sent).toHaveLength(1);
    }
  });
});

describe('the Quran goal', () => {
  const none = () => ok({ hasGoal: false });
  const has = (goalId: string) => ok({ hasGoal: true, goalId });
  const body = (days: number) => ({
    type: 'QURAN_RANGE',
    amount: '1:1-114:6',
    duration: days,
    category: 'QURAN',
  });

  it('finds a goal of any type, asking range, pages, then time', async () => {
    replies = [none(), none(), has('g9')];
    const { findQuranGoalId } = await load();
    expect(await findQuranGoalId('t', 'UTC')).toBe('g9');
    expect(sent.map((call) => call.url.searchParams.get('type'))).toEqual([
      'QURAN_RANGE',
      'QURAN_PAGES',
      'QURAN_TIME',
    ]);
    expect(sent[0]?.url.pathname).toMatch(/\/goals\/get-todays-plan$/);
    expect(sent[0]?.url.searchParams.get('mushafId')).toBe(String(QF_MUSHAF_ID));
  });

  it('stops at the first type that has a goal, and answers null when none does', async () => {
    replies = [has('g1')];
    const { findQuranGoalId } = await load();
    expect(await findQuranGoalId('t', 'UTC')).toBe('g1');
    expect(sent).toHaveLength(1);

    sent.length = 0;
    replies = [none(), none(), none()];
    expect(await findQuranGoalId('t', 'UTC')).toBeNull();
    expect(sent).toHaveLength(3);
  });

  it('updates the goal it finds', async () => {
    replies = [has('g1'), ok()];
    const { saveQuranGoal } = await load();
    await saveQuranGoal('t', 'Asia/Karachi', { kind: 'months', months: 3 });
    const put = sent[1];
    expect(put?.method).toBe('PUT');
    expect(put?.url.pathname).toMatch(/\/goals\/g1$/);
    expect(put?.url.searchParams.get('mushafId')).toBe(String(QF_MUSHAF_ID));
    expect(put?.body).toEqual(body(90));
    expect(sent.every((call) => call.headers.get('x-timezone') === 'Asia/Karachi')).toBe(true);
  });

  it('creates the goal when there is none', async () => {
    replies = [none(), none(), none(), ok({ id: 'new' })];
    const { saveQuranGoal } = await load();
    await saveQuranGoal('t', 'UTC', { kind: 'surah' });
    const post = sent[3];
    expect(post?.method).toBe('POST');
    expect(post?.url.pathname).toMatch(/\/goals$/);
    expect(post?.url.searchParams.get('mushafId')).toBe(String(QF_MUSHAF_ID));
    expect(post?.body).toEqual(body(114));
    expect(post?.headers.get('x-timezone')).toBe('UTC');
  });

  it('finds the id again and updates when the create answers 409', async () => {
    replies = [none(), none(), none(), json({ success: false }, 409), has('g2'), ok()];
    const { saveQuranGoal } = await load();
    await saveQuranGoal('t', 'UTC', { kind: 'juz' });
    expect(sent.map((call) => call.method)).toEqual(['GET', 'GET', 'GET', 'POST', 'GET', 'PUT']);
    expect(sent[5]?.url.pathname).toMatch(/\/goals\/g2$/);
    expect(sent[5]?.body).toEqual(body(210));
  });

  it('gives up with goal_conflict after one create and one re-find', async () => {
    replies = [none(), none(), none(), json({ success: false }, 409), none(), none(), none()];
    const { saveQuranGoal } = await load();
    const error = await settle(saveQuranGoal('t', 'UTC', { kind: 'juz' }));
    expect(kindOf(error)).toBe('goal_conflict');
    expect(sent.filter((call) => call.method === 'POST')).toHaveLength(1);
    expect(sent).toHaveLength(7);
  });

  it('does not retry a create that failed with a 5xx', async () => {
    replies = [none(), none(), none(), json({}, 503)];
    const { saveQuranGoal } = await load();
    const error = await settle(saveQuranGoal('t', 'UTC', { kind: 'surah' }));
    expect(kindOf(error)).toBe('server');
    expect(sent.filter((call) => call.method === 'POST')).toHaveLength(1);
  });

  it('deletes the goal it finds, in the QURAN category', async () => {
    replies = [has('g1'), ok({ message: 'deleted' })];
    const { deleteQuranGoal } = await load();
    await deleteQuranGoal('t', 'Asia/Karachi');
    const del = sent[1];
    expect(del?.method).toBe('DELETE');
    expect(del?.url.pathname).toMatch(/\/goals\/g1$/);
    expect(del?.url.searchParams.get('category')).toBe('QURAN');
    expect(del?.headers.get('x-timezone')).toBe('Asia/Karachi');
  });

  it('counts a goal that is already gone as removed', async () => {
    replies = [has('g1'), json({ success: false }, 404)];
    const { deleteQuranGoal } = await load();
    await expect(deleteQuranGoal('t', 'UTC')).resolves.toBeUndefined();
  });

  it('finds the goal in a plan whose progress, counts and ranges are null', async () => {
    replies = [json(fixture('goal-nulls'))];
    const { findQuranGoalId } = await load();
    expect(await findQuranGoalId('t', 'UTC')).toBe('g-1');
  });

  it('deletes the goal found in a plan full of nulls', async () => {
    replies = [json(fixture('goal-nulls')), ok({ message: 'deleted' })];
    const { deleteQuranGoal } = await load();
    await deleteQuranGoal('t', 'UTC');
    expect(sent[1]?.method).toBe('DELETE');
    expect(sent[1]?.url.pathname).toMatch(/\/goals\/g-1$/);
  });

  it('reads a null goalId as no goal', async () => {
    replies = [ok({ hasGoal: true, goalId: null }), none(), none()];
    const { findQuranGoalId } = await load();
    expect(await findQuranGoalId('t', 'UTC')).toBeNull();
  });

  it('makes no delete when there is no goal', async () => {
    replies = [none(), none(), none()];
    const { deleteQuranGoal } = await load();
    await deleteQuranGoal('t', 'UTC');
    expect(sent.some((call) => call.method === 'DELETE')).toBe(false);
  });
});

describe('failures', () => {
  it('turns a malformed response into a parse error', async () => {
    replies = [json({ success: true, data: [{ id: 5 }] })];
    const { latestSession } = await load();
    expect(kindOf(await latestSession('t').catch((e: unknown) => e))).toBe('parse');
  });

  it('names where a body broke its schema and how, never the values, and keeps them out of the message', async () => {
    replies = [json({ success: true, data: { hasGoal: 'secret-value', goalId: 42 } })];
    const { findQuranGoalId } = await load();
    const error = (await findQuranGoalId('t', 'UTC').catch((e: unknown) => e)) as QfError;
    expect(error.kind).toBe('parse');
    expect(error.issues).toEqual(['data.hasGoal: invalid_type', 'data.goalId: invalid_type']);
    expect(error.message).toBe('QF parse (200) on /goals/get-todays-plan');
    expect(JSON.stringify(error.issues)).not.toMatch(/secret-value|42/);
  });

  it('maps a 401 to the auth kind without retrying', async () => {
    replies = [json({ message: 'no', success: false }, 401)];
    const { latestSession } = await load();
    expect(kindOf(await latestSession('t').catch((e: unknown) => e))).toBe('auth');
    expect(sent).toHaveLength(1);
  });

  it('does not retry other 4xx', async () => {
    replies = [json({ message: 'bad', success: false }, 422)];
    const { latestSession } = await load();
    const error = await latestSession('t').catch((e: unknown) => e);
    expect(kindOf(error)).toBe('bad_request');
    expect(sent).toHaveLength(1);
  });

  it('retries a 429 and a 5xx with backoff, then succeeds', async () => {
    replies = [json({}, 429, { 'retry-after': '1' }), json({}, 503), json(fixture('reading-sessions'))];
    const { latestSession } = await load();
    const result = (await settle(latestSession('t'))) as { surah: number };
    expect(result.surah).toBe(68);
    expect(sent).toHaveLength(3);
  });

  it('never retries a POST after a 5xx, which may already have created the thing', async () => {
    replies = [json({}, 503), json({ success: true, data: {} })];
    const { saveReadingSession } = await load();
    expect(kindOf(await settle(saveReadingSession('t', 68, 4)))).toBe('server');
    expect(sent).toHaveLength(1);
  });

  it('still retries a POST after a 429', async () => {
    replies = [json({}, 429), json({ success: true, data: {} })];
    const { saveReadingSession } = await load();
    await settle(saveReadingSession('t', 68, 4));
    expect(sent).toHaveLength(2);
  });

  it('retries a DELETE after a 503, since repeating it is safe', async () => {
    replies = [json(fixture('bookmark')), ok([]), json({}, 503), ok()];
    const { removeBookmark } = await load();
    await settle(removeBookmark('t', '68:4'));
    expect(sent.map((call) => call.method)).toEqual(['GET', 'GET', 'DELETE', 'DELETE']);
  });

  it('gives up after three attempts', async () => {
    replies = [json({}, 500), json({}, 500), json({}, 500)];
    const { latestSession } = await load();
    expect(kindOf(await settle(latestSession('t')))).toBe('server');
    expect(sent).toHaveLength(3);
  });

  it('keeps the token and body out of the error message', async () => {
    replies = [json({ message: 'secret-detail', success: false }, 403)];
    const { latestSession } = await load();
    const error = (await latestSession('super-secret-token').catch((e: unknown) => e)) as QfError;
    expect(error.message).not.toContain('super-secret-token');
    expect(error.message).not.toContain('secret-detail');
  });
});

describe('folders', () => {
  it("lists named collections only, never quran.com's virtual Favorites", async () => {
    const { listFolders } = await load();
    replies.push(
      json({
        success: true,
        data: [
          { id: '__default__', name: 'Favorites', isDefault: true, bookmarksCount: 9 },
          { id: 'c1', name: 'Patience', isDefault: false, bookmarksCount: 2 },
          { id: 'c2', name: 'Mercy', count: 1 },
        ],
        pagination: { hasNextPage: false },
      }),
    );
    expect(await listFolders('token')).toEqual([
      { id: 'c1', name: 'Patience', count: 2 },
      { id: 'c2', name: 'Mercy', count: 1 },
    ]);
    expect(sent[0]?.url.pathname).toMatch(/\/collections$/);
  });

  it("reads a folder's ayahs across pages and skips other bookmark types", async () => {
    const { folderKeys } = await load();
    const item = (key: number, verseNumber: number | null, type = 'ayah') => ({
      id: `b${key}`,
      type,
      key,
      verseNumber,
    });
    replies.push(
      json({
        data: { bookmarks: [item(2, 153), item(18, null, 'surah')] },
        pagination: { endCursor: 'x', hasNextPage: true },
      }),
      json({ data: { bookmarks: [item(94, 5)] }, pagination: { hasNextPage: false } }),
    );
    expect(await folderKeys('token', 'c1')).toEqual(['2:153', '94:5']);
    expect(sent[1]?.url.searchParams.get('after')).toBe('x');
  });

  it('files an ayah against our mushaf and reads its folders without Favorites', async () => {
    const { addToFolder, foldersOfVerse } = await load();
    replies.push(ok(), json({ success: true, data: ['__default__', 'c1'] }));
    await addToFolder('token', 'c1', '2:153');
    expect(sent[0]?.body).toEqual({ key: 2, type: 'ayah', verseNumber: 153, mushafId: QF_MUSHAF_ID });
    expect(await foldersOfVerse('token', '2:153')).toEqual(['c1']);
  });
});
