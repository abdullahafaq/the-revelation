import 'server-only';
import type { z } from 'zod';
import { authEndpoints, QF_MUSHAF_ID } from '../auth/config.ts';
import { QF_GOAL_RANGE, qfGoalDays, type SharedGoal } from '../goals/qf-goal.ts';
import type { Note, ReadingSession } from '../progress/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import { decodeEntities } from '../text/entities.ts';
import { qfCredentials } from './env.ts';
import { isRetryable, isTimeout, kindForStatus, QfError, shapeIssues } from './errors.ts';
import { backoff, retryAfter, sleep } from './http.ts';
import {
  activityPage,
  anyResponse,
  bookmarkCollectionIds,
  bookmarkResponse,
  bookmarksPage,
  collectionItemsPage,
  collectionResponse,
  collectionsPage,
  goalResponse,
  noteResponse,
  notesPage,
  preferencesResponse,
  type RawCollection,
  type RawNote,
  sessionsPage,
} from './user-schemas.ts';

// QF's User API acts for one signed-in user, so every call takes that user's access token. The
// token, the request bodies and the response bodies are never logged or put in an error message.

const TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 3;
const MAX_PAGES = 50;
const PAGE_SIZE = 20;
const NOTES_PAGE_SIZE = 50;
const LATEST_NOTES_WINDOW = 20;
// A goal made on quran.com can be any of these; ours is a range. Asked in this order.
const GOAL_TYPES = ['QURAN_RANGE', 'QURAN_PAGES', 'QURAN_TIME'] as const;

type Query = Record<string, string | number | undefined>;

interface Call<S extends z.ZodType> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Query;
  body?: unknown;
  /** Only goals and activity days read it: QF needs the user's own day boundaries. */
  timezone?: string;
  /** False for a write that must never be sent twice, not even after a 429. */
  retry?: boolean;
  schema: S;
}

function buildUrl(path: string, query: Query = {}): string {
  const url = new URL(`${authEndpoints().userApi}${path}`);
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(name, String(value));
  }
  return url.toString();
}

async function attemptOnce<S extends z.ZodType>(
  token: string,
  clientId: string,
  { method = 'GET', path, query, body, timezone, schema }: Call<S>,
): Promise<
  { done: true; value: z.infer<S> } | { done: false; error: QfError; delayMs?: number | undefined }
> {
  const headers: Record<string, string> = {
    'x-auth-token': token,
    'x-client-id': clientId,
    accept: 'application/json',
  };
  if (timezone) headers['x-timezone'] = timezone;
  if (body !== undefined) headers['content-type'] = 'application/json';

  let response: Response;
  let parsedBody: unknown;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        done: false,
        error: new QfError(kindForStatus(response.status), path, response.status),
        delayMs: retryAfter(response),
      };
    }
    parsedBody = await response.json();
  } catch (cause) {
    if (cause instanceof SyntaxError)
      return { done: false, error: new QfError('parse', path, 200, 'not JSON') };
    return { done: false, error: new QfError(isTimeout(cause) ? 'timeout' : 'network', path) };
  }

  const parsed = schema.safeParse(parsedBody);
  if (!parsed.success) {
    return {
      done: false,
      error: new QfError('parse', path, response.status, undefined, shapeIssues(parsed.error.issues)),
    };
  }
  return { done: true, value: parsed.data };
}

/**
 * Calls one User API path and parses the reply, with backoff like `qfGet`. GET, PATCH and DELETE
 * retry timeouts, network errors, 429s and 5xx: repeating them changes nothing. Only a POST is
 * held back: it retries a 429 alone, since any other failure may already have created the row
 * (a duplicate note). A 401 is never retried: refreshing the token is the caller's job (it holds
 * the refresh token).
 */
async function call<S extends z.ZodType>(token: string, request: Call<S>): Promise<z.infer<S>> {
  const { clientId } = await qfCredentials();
  const method = request.method ?? 'GET';

  for (let attempt = 0; ; attempt++) {
    const result = await attemptOnce(token, clientId, request);
    if (result.done) return result.value;

    const { kind } = result.error;
    // A POST that failed ambiguously (timeout, gateway error) may already have created the thing,
    // and retrying would duplicate it. Only a 429 is known not to have been processed.
    const retry = method === 'POST' ? kind === 'rate_limited' : isRetryable(kind);
    if (request.retry === false || !retry || attempt + 1 >= MAX_ATTEMPTS) throw result.error;
    await sleep(result.delayMs ?? backoff(attempt));
  }
}

/** Runs `request`, answering null on a 404 instead of throwing. */
async function callOrMissing<S extends z.ZodType>(
  token: string,
  request: Call<S>,
): Promise<z.infer<S> | null> {
  try {
    return await call(token, request);
  } catch (error) {
    if (error instanceof QfError && error.kind === 'not_found') return null;
    throw error;
  }
}

interface Paged<T> {
  data: T[];
  pagination?: { endCursor?: string | undefined; hasNextPage?: boolean | undefined } | undefined;
}

/** Follows QF's cursor pages until `hasNextPage` is false, with a hard cap against a loop. */
async function allPages<S extends z.ZodType<Paged<unknown>>>(
  token: string,
  request: Call<S>,
  cursorParam: 'after' | 'cursor',
): Promise<z.infer<S>['data']> {
  const items: z.infer<S>['data'] = [];
  let cursor: string | undefined;
  for (let pageNumber = 0; pageNumber < MAX_PAGES; pageNumber++) {
    const page: z.infer<S> = await call(token, {
      ...request,
      query: { ...request.query, [cursorParam]: cursor },
    });
    items.push(...page.data);
    cursor = page.pagination?.endCursor;
    if (!page.pagination?.hasNextPage || !cursor) break;
  }
  return items;
}

/** `2:255` or `2:255-257` to QF's `2:255-2:257`. Null for anything that isn't a verse key. */
export function keyToRange(key: string): string | null {
  const range = parseVerseKey(key);
  return range && `${range.surah}:${range.from}-${range.surah}:${range.to}`;
}

/** QF's `2:255-2:257` to our `2:255-257`. Null for a range across surahs, which we can't show. */
export function rangeToKey(range: string): string | null {
  const match = /^(\d+):(\d+)-(\d+):(\d+)$/.exec(range);
  if (!match || match[1] !== match[3]) return null;
  const from = `${match[1]}:${match[2]}`;
  const key = match[2] === match[4] ? from : `${from}-${match[4]}`;
  return parseVerseKey(key) ? key : null;
}

function singleVerse(key: string, path: string): { surah: number; ayah: number } {
  const range = parseVerseKey(key);
  if (!range || range.from !== range.to)
    throw new QfError('bad_request', path, undefined, 'not a single verse');
  return { surah: range.surah, ayah: range.from };
}

const keyOf = (bookmark: { key: number; verseNumber?: number | null | undefined }) =>
  `${bookmark.key}:${bookmark.verseNumber}`;

export async function listBookmarkKeys(token: string): Promise<{ key: string; id: string }[]> {
  const bookmarks = await allPages(
    token,
    {
      path: '/bookmarks',
      query: { mushafId: QF_MUSHAF_ID, type: 'ayah', first: PAGE_SIZE },
      schema: bookmarksPage,
    },
    'after',
  );
  return bookmarks
    .filter((bookmark) => bookmark.type === 'ayah' && bookmark.verseNumber != null)
    .map((bookmark) => ({ key: keyOf(bookmark), id: bookmark.id }));
}

export async function addBookmark(token: string, key: string): Promise<void> {
  const { surah, ayah } = singleVerse(key, '/bookmarks');
  await call(token, {
    method: 'POST',
    path: '/bookmarks',
    body: { key: surah, type: 'ayah', verseNumber: ayah, mushafId: QF_MUSHAF_ID },
    schema: anyResponse,
  });
}

/** Every collection one ayah is in, quran.com's virtual Favorites (`__default__`) included. */
async function collectionsOfVerse(token: string, key: string): Promise<string[]> {
  const { surah, ayah } = singleVerse(key, '/bookmarks/collections');
  const found = await callOrMissing(token, {
    path: '/bookmarks/collections',
    // QF answers 422 without a page size; 20 is its maximum and more folders than any verse sits in.
    query: {
      key: surah,
      type: 'ayah',
      verseNumber: ayah,
      mushafId: QF_MUSHAF_ID,
      includeDefault: 'true',
      first: PAGE_SIZE,
    },
    schema: bookmarkCollectionIds,
  });
  return found?.data ?? [];
}

/**
 * Detaches the verse from Favorites and every folder before deleting it: QF's
 * `DELETE /bookmarks/{id}` removes orphan bookmarks only and silently keeps attached ones.
 * A bookmark that is already gone counts as removed.
 */
export async function removeBookmark(token: string, key: string): Promise<void> {
  const { surah, ayah } = singleVerse(key, '/bookmarks/bookmark');
  const found = await callOrMissing(token, {
    path: '/bookmarks/bookmark',
    query: { key: surah, type: 'ayah', verseNumber: ayah, mushafId: QF_MUSHAF_ID },
    schema: bookmarkResponse,
  });
  if (!found) return;
  let collections: string[];
  try {
    collections = await collectionsOfVerse(token, key);
  } catch (error) {
    // A session from before the folders permission gets 403 here; treat as empty so plain bookmarks still remove.
    if (error instanceof QfError && error.kind === 'forbidden') collections = [];
    else throw error;
  }
  for (const id of collections) {
    await removeFromFolder(token, id, key);
  }
  await callOrMissing(token, {
    method: 'DELETE',
    path: `/bookmarks/${encodeURIComponent(found.data.id)}`,
    schema: anyResponse,
  });
}

export async function latestSession(token: string): Promise<ReadingSession | null> {
  const { data } = await call(token, {
    path: '/reading-sessions',
    query: { first: 1 },
    schema: sessionsPage,
  });
  const latest = data[0];
  if (!latest?.chapterNumber || !latest.verseNumber) return null;
  return { surah: latest.chapterNumber, ayah: latest.verseNumber, at: latest.updatedAt };
}

export async function saveReadingSession(token: string, surah: number, ayah: number): Promise<void> {
  await call(token, {
    method: 'POST',
    path: '/reading-sessions',
    body: { chapterNumber: surah, verseNumber: ayah },
    schema: anyResponse,
  });
}

/** QF stores note bodies HTML-entity-encoded; one decode gives back what the reader wrote. */
function toNote(raw: RawNote, key: string): Note {
  return { key, text: decodeEntities(raw.body), updatedAt: raw.updatedAt };
}

/** Notes whose range maps to one of our keys, in the order QF sent them. */
function mappable(raw: RawNote[]): Note[] {
  return raw.flatMap((entry) => {
    const [range, ...rest] = entry.ranges ?? [];
    const key = range !== undefined && rest.length === 0 ? rangeToKey(range) : null;
    return key ? [toNote(entry, key)] : [];
  });
}

/** Every note whose range is exactly this key, newest first. */
async function exactNotes(token: string, key: string): Promise<RawNote[]> {
  const range = parseVerseKey(key);
  const wanted = keyToRange(key);
  if (!range || !wanted) throw new QfError('bad_request', '/notes/by-verse', undefined, 'not a verse key');
  const verseKey = `${range.surah}:${range.from}`;
  // The spec also lists verseKey as a query parameter, but QF answers 422 when it is sent there as
  // well; quran.com sends the path alone.
  // QF answers 404 for a verse with no notes; that is "none yet", not a failure.
  const page = await callOrMissing(token, {
    path: `/notes/by-verse/${verseKey}`,
    schema: notesPage,
  });
  return (page?.data ?? [])
    .filter((entry) => entry.ranges?.length === 1 && entry.ranges[0] === wanted)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** Our "one note per verse" is the newest QF note whose ranges are exactly that verse. */
export async function noteForVerse(token: string, key: string): Promise<{ id: string; note: Note } | null> {
  const [newest] = await exactNotes(token, key);
  return newest ? { id: newest.id, note: toNote(newest, key) } : null;
}

/** A window rather than one note, so a newest note we can't show doesn't hide the one beneath. */
export async function latestNote(token: string): Promise<Note | null> {
  const { data } = await call(token, {
    path: '/notes',
    query: { limit: LATEST_NOTES_WINDOW, sortBy: 'newest' },
    schema: notesPage,
  });
  return mappable(data)[0] ?? null;
}

export async function allNotes(token: string): Promise<Note[]> {
  const notes = await allPages(
    token,
    { path: '/notes', query: { limit: NOTES_PAGE_SIZE, sortBy: 'newest' }, schema: notesPage },
    'cursor',
  );
  return mappable(notes);
}

/** Always a new note on the verse, beside any it has: sync appends and never writes over one. */
export async function createNote(token: string, key: string, text: string): Promise<Note> {
  const range = keyToRange(key);
  if (!range) throw new QfError('bad_request', '/notes', undefined, 'not a verse key');
  const { data } = await call(token, {
    method: 'POST',
    path: '/notes',
    body: { body: text, ranges: [range] },
    schema: noteResponse,
  });
  return toNote(data, key);
}

export async function saveNote(token: string, key: string, text: string): Promise<Note> {
  const existing = await noteForVerse(token, key);
  if (!existing) return createNote(token, key, text);
  const { data } = await call(token, {
    method: 'PATCH',
    path: `/notes/${encodeURIComponent(existing.id)}`,
    body: { body: text },
    schema: noteResponse,
  });
  return toNote(data, key);
}

/** Removes every exact note for the verse, so an older one made on quran.com doesn't reappear. */
export async function deleteNote(token: string, key: string): Promise<void> {
  for (const entry of await exactNotes(token, key)) {
    await callOrMissing(token, {
      method: 'DELETE',
      path: `/notes/${encodeURIComponent(entry.id)}`,
      schema: anyResponse,
    });
  }
}

async function planFor(token: string, timezone: string, type: string) {
  const { data } = await call(token, {
    path: '/goals/get-todays-plan',
    query: { type, mushafId: QF_MUSHAF_ID },
    timezone,
    schema: goalResponse,
  });
  return data;
}

/**
 * The id of the reader's Quran goal, whatever its type: QF allows one, and one made on quran.com may
 * be pages or time. Null when there is none.
 */
export async function findQuranGoalId(token: string, timezone: string): Promise<string | null> {
  for (const type of GOAL_TYPES) {
    const plan = await planFor(token, timezone, type);
    if (plan.hasGoal && plan.goalId) return plan.goalId;
  }
  return null;
}

function qfGoalRequest(goal: SharedGoal) {
  return { type: 'QURAN_RANGE', amount: QF_GOAL_RANGE, duration: qfGoalDays(goal), category: 'QURAN' };
}

function updateGoal(token: string, timezone: string, id: string, goal: SharedGoal): Promise<unknown> {
  return call(token, {
    method: 'PUT',
    path: `/goals/${encodeURIComponent(id)}`,
    query: { mushafId: QF_MUSHAF_ID },
    body: qfGoalRequest(goal),
    timezone,
    schema: anyResponse,
  });
}

/**
 * Updates the reader's Quran goal, or creates it. A create QF refuses with 409 means a goal exists
 * that we didn't see: find it once and update it. If it still can't be found, stop with
 * `goal_conflict` rather than loop.
 */
export async function saveQuranGoal(token: string, timezone: string, goal: SharedGoal): Promise<void> {
  const known = await findQuranGoalId(token, timezone);
  if (known) {
    await updateGoal(token, timezone, known, goal);
    return;
  }
  try {
    await call(token, {
      method: 'POST',
      path: '/goals',
      query: { mushafId: QF_MUSHAF_ID },
      body: qfGoalRequest(goal),
      timezone,
      schema: anyResponse,
    });
  } catch (error) {
    if (!(error instanceof QfError && error.status === 409)) throw error;
    const existing = await findQuranGoalId(token, timezone);
    if (!existing) throw new QfError('goal_conflict', '/goals', 409);
    await updateGoal(token, timezone, existing, goal);
  }
}

/** No goal means nothing to remove. */
export async function deleteQuranGoal(token: string, timezone: string): Promise<void> {
  const id = await findQuranGoalId(token, timezone);
  if (!id) return;
  // Already gone (removed on quran.com or in another tab, or a first DELETE that answered late) is done.
  await callOrMissing(token, {
    method: 'DELETE',
    path: `/goals/${encodeURIComponent(id)}`,
    query: { category: 'QURAN' },
    timezone,
    schema: anyResponse,
  });
}

export interface ActivityDay {
  date: string;
  progress?: number | undefined;
  versesRead?: number | undefined;
  pagesRead?: number | undefined;
  secondsRead?: number | undefined;
}

export async function activityDays(
  token: string,
  from: string,
  to: string,
  timezone: string,
): Promise<ActivityDay[]> {
  const days = await allPages(
    token,
    {
      path: '/activity-days',
      query: { from, to, type: 'QURAN', first: PAGE_SIZE },
      timezone,
      schema: activityPage,
    },
    'after',
  );
  return days;
}

/**
 * Credits reading to today on the account, in the reader's zone: no date is sent, so QF picks the
 * day. Sent once only: QF adds the seconds up, so a repeat could count the same reading twice.
 * `ranges` are verse keys (`18:1-10`).
 */
export async function addReadingActivity(
  token: string,
  timezone: string,
  { seconds, ranges }: { seconds: number; ranges: readonly string[] },
): Promise<void> {
  const path = '/activity-days';
  await call(token, {
    method: 'POST',
    path,
    body: {
      type: 'QURAN',
      seconds,
      ranges: ranges.map((key) => {
        const range = keyToRange(key);
        if (!range) throw new QfError('bad_request', path, undefined, 'not a verse key');
        return range;
      }),
      mushafId: QF_MUSHAF_ID,
    },
    timezone,
    retry: false,
    schema: anyResponse,
  });
}

export interface PreferencesView {
  theme?: string | undefined;
  readingOrder?: 'revelation' | 'mushaf' | undefined;
  /** quran.com's chapter-reciter id, the same id space as ours. */
  reciterId?: number | undefined;
  /** In the reader's order on quran.com; the first is the one they read. */
  translationIds?: number[] | undefined;
}

export async function preferences(token: string): Promise<PreferencesView> {
  const { data } = await call(token, { path: '/preferences', schema: preferencesResponse });
  const byRevelation = data.reading?.isReadingByRevelationOrder;
  return {
    theme: data.theme?.type,
    readingOrder: byRevelation === undefined ? undefined : byRevelation ? 'revelation' : 'mushaf',
    reciterId: data.audio?.reciter,
    translationIds: data.translations?.selectedTranslations,
  };
}

/** The reciter quran.com plays, in the group and key quran.com itself writes. */
export async function saveReciter(token: string, reciterId: number): Promise<void> {
  await call(token, {
    method: 'POST',
    path: '/preferences',
    body: { group: 'audio', key: 'reciter', value: reciterId },
    schema: anyResponse,
  });
}

/**
 * Puts the translation first in the account's list. The others stay: quran.com shows several at
 * once, and dropping the ones the reader chose there would undo their choices (the owner's rule: add,
 * never replace).
 */
export async function saveFirstTranslation(token: string, translationId: number): Promise<void> {
  const current = (await preferences(token)).translationIds ?? [];
  if (current[0] === translationId) return;
  await call(token, {
    method: 'POST',
    path: '/preferences',
    body: {
      group: 'translations',
      key: 'selectedTranslations',
      value: [translationId, ...current.filter((id) => id !== translationId)],
    },
    schema: anyResponse,
  });
}

// Folders are quran.com's collections. Its Favorites is a virtual collection (`__default__`) that
// every plain bookmark lands in; we show it as "All bookmarks" and never list it as a folder.

export const DEFAULT_COLLECTION = '__default__';

export interface Folder {
  id: string;
  name: string;
  count: number;
}

function toFolder(raw: RawCollection): Folder {
  return { id: raw.id, name: raw.name, count: raw.bookmarksCount ?? raw.count ?? 0 };
}

const folderPath = (id: string) => `/collections/${encodeURIComponent(id)}`;

function ayahBody(key: string, path: string) {
  const { surah, ayah } = singleVerse(key, path);
  return { key: surah, type: 'ayah', verseNumber: ayah, mushafId: QF_MUSHAF_ID };
}

/** Every named folder, A to Z, empty ones included. */
export async function listFolders(token: string): Promise<Folder[]> {
  const collections = await allPages(
    token,
    { path: '/collections', query: { sortBy: 'alphabetical', first: PAGE_SIZE }, schema: collectionsPage },
    'after',
  );
  return collections.filter((raw) => !raw.isDefault && raw.id !== DEFAULT_COLLECTION).map(toFolder);
}

export async function createFolder(token: string, name: string): Promise<Folder> {
  const { data } = await call(token, {
    method: 'POST',
    path: '/collections',
    body: { name },
    schema: collectionResponse,
  });
  return toFolder(data);
}

export async function renameFolder(token: string, id: string, name: string): Promise<void> {
  await call(token, { method: 'POST', path: folderPath(id), body: { name }, schema: anyResponse });
}

/** A folder that is already gone counts as deleted. Its verses stay bookmarked. */
export async function deleteFolder(token: string, id: string): Promise<void> {
  await callOrMissing(token, { method: 'DELETE', path: folderPath(id), schema: anyResponse });
}

/** The ayahs in one folder, in mushaf order. */
export async function folderKeys(token: string, id: string): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  for (let pageNumber = 0; pageNumber < MAX_PAGES; pageNumber++) {
    const page = await call(token, {
      path: folderPath(id),
      query: { sortBy: 'verseKey', first: PAGE_SIZE, after: cursor },
      schema: collectionItemsPage,
    });
    for (const bookmark of page.data.bookmarks) {
      if (bookmark.type === 'ayah' && bookmark.verseNumber != null) keys.push(keyOf(bookmark));
    }
    cursor = page.pagination?.endCursor;
    if (!page.pagination?.hasNextPage || !cursor) break;
  }
  return keys;
}

/** The named folders one ayah is in. A verse that isn't bookmarked is in none. */
export async function foldersOfVerse(token: string, key: string): Promise<string[]> {
  const { surah, ayah } = singleVerse(key, '/bookmarks/collections');
  const found = await callOrMissing(token, {
    path: '/bookmarks/collections',
    // QF answers 422 without a page size; 20 is its maximum and more folders than any verse sits in.
    query: { key: surah, type: 'ayah', verseNumber: ayah, mushafId: QF_MUSHAF_ID, first: PAGE_SIZE },
    schema: bookmarkCollectionIds,
  });
  return (found?.data ?? []).filter((id) => id !== DEFAULT_COLLECTION);
}

/** Bookmarks the ayah too if it wasn't, as quran.com does. */
export async function addToFolder(token: string, id: string, key: string): Promise<void> {
  const path = `${folderPath(id)}/bookmarks`;
  await call(token, { method: 'POST', path, body: ayahBody(key, path), schema: anyResponse });
}

/** Takes the ayah out of one folder. QF drops the bookmark only if it is then in no folder at all. */
export async function removeFromFolder(token: string, id: string, key: string): Promise<void> {
  const path = `${folderPath(id)}/bookmarks`;
  await callOrMissing(token, { method: 'DELETE', path, body: ayahBody(key, path), schema: anyResponse });
}
