import 'server-only';
import type { z } from 'zod';
import { authEndpoints, QF_MUSHAF_ID } from '../auth/config.ts';
import type { Note, ReadingSession } from '../progress/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import { qfCredentials } from './env.ts';
import { isRetryable, isTimeout, kindForStatus, QfError } from './errors.ts';
import { backoff, retryAfter, sleep } from './http.ts';
import {
  activityPage,
  anyResponse,
  bookmarkResponse,
  bookmarksPage,
  goalResponse,
  noteResponse,
  notesPage,
  preferencesResponse,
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
const GOAL_TYPE = 'QURAN_PAGES';

type Query = Record<string, string | number | undefined>;

interface Call<S extends z.ZodType> {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  query?: Query;
  body?: unknown;
  /** Only goals and activity days read it: QF needs the user's own day boundaries. */
  timezone?: string;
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
    const where = parsed.error.issues
      .slice(0, 3)
      .map((issue) => issue.path.join('.') || '(root)')
      .join(', ');
    return {
      done: false,
      error: new QfError('parse', path, response.status, `unexpected shape at ${where}`),
    };
  }
  return { done: true, value: parsed.data };
}

/**
 * Calls one User API path and parses the reply. Retries rate limits and server errors with
 * backoff like `qfGet`. A write that timed out or lost its connection may already have landed,
 * so those aren't retried for writes. A 401 is not retried: refreshing the token is the
 * caller's job (it holds the refresh token).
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
    if (!retry || attempt + 1 >= MAX_ATTEMPTS) throw result.error;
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

const ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
};

/** QF stores notes HTML-entity-encoded. One pass, so `&amp;amp;` comes back as the text `&amp;`. */
export function decodeEntities(value: string): string {
  return value.replace(
    /&(?:(lt|gt|amp|quot|apos)|#(\d{1,7})|#x([0-9a-f]{1,6}));/gi,
    (match, name, dec, hex) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? match;
      const code = dec ? Number(dec) : Number.parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    },
  );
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

/** A bookmark that is already gone counts as removed. */
export async function removeBookmark(token: string, key: string): Promise<void> {
  const { surah, ayah } = singleVerse(key, '/bookmarks/bookmark');
  const found = await callOrMissing(token, {
    path: '/bookmarks/bookmark',
    query: { key: surah, type: 'ayah', verseNumber: ayah, mushafId: QF_MUSHAF_ID },
    schema: bookmarkResponse,
  });
  if (!found) return;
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
  // The spec declares verseKey as a query parameter although the route has it in the path.
  const { data } = await call(token, {
    path: `/notes/by-verse/${verseKey}`,
    query: { verseKey },
    schema: notesPage,
  });
  return data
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

export interface GoalView {
  hasGoal: boolean;
  date?: string | undefined;
  progress?: number | undefined;
  pagesRead?: number | undefined;
  dailyTargetPages?: number | undefined;
}

export async function todaysGoal(token: string, timezone: string): Promise<GoalView> {
  const { data } = await call(token, {
    path: '/goals/get-todays-plan',
    query: { type: GOAL_TYPE, mushafId: QF_MUSHAF_ID },
    timezone,
    schema: goalResponse,
  });
  return data;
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

export interface PreferencesView {
  theme?: string | undefined;
  readingOrder?: 'revelation' | 'mushaf' | undefined;
}

export async function preferences(token: string): Promise<PreferencesView> {
  const { data } = await call(token, { path: '/preferences', schema: preferencesResponse });
  const byRevelation = data.reading?.isReadingByRevelationOrder;
  return {
    theme: data.theme?.type,
    readingOrder: byRevelation === undefined ? undefined : byRevelation ? 'revelation' : 'mushaf',
  };
}
