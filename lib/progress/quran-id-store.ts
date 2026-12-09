import { z } from 'zod';
import type { Note, ProgressStore } from './types.ts';

/** Quran ID refuses a note shorter than this (after trimming), so it is never sent. */
export const NOTE_MIN_LENGTH = 6;

/** Long enough for another tab's refresh to land its rotated cookie, short enough to go unnoticed (D-038). */
const RETRY_AFTER_REFRESH_MS = 500;

const keysAnswer = z.object({ keys: z.array(z.string()) });
const sessionAnswer = z.object({
  session: z.object({ surah: z.number(), ayah: z.number(), at: z.string() }).nullable(),
});
const noteSchema = z.object({ key: z.string(), text: z.string(), updatedAt: z.string() });
const noteAnswer = z.object({ note: noteSchema.nullable() });
const notesAnswer = z.object({ notes: z.array(noteSchema) });
const savedNoteAnswer = z.object({ note: noteSchema });
const errorAnswer = z.object({ error: z.string() });

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** The sync's writes: they only ever add, so nothing on the account is removed or written over. */
export interface QuranIdStore extends ProgressStore {
  /** A POST whatever the account holds: never a remove, even if the verse appeared there meanwhile. */
  addBookmark(key: string): Promise<void>;
  /** A new note beside any the verse has, never an edit of one. */
  appendNote(key: string, text: string): Promise<Note>;
}

interface Options {
  /** Where everything Quran ID has no model for stays: read surahs, moments, prefs and goal. */
  local: ProgressStore;
  fetch?: Fetch;
  /** The session is gone for good: the provider signs out and swaps back to `local`. */
  onExpired: () => void;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function errorCode(response: Response): Promise<string | null> {
  try {
    const parsed = errorAnswer.safeParse(await response.json());
    return parsed.success ? parsed.data.error : null;
  } catch {
    return null;
  }
}

/**
 * Bookmarks, the reading session and notes live in Quran ID, through `/api/user/*`. Requests go one
 * at a time, in order: QF rotates refresh tokens, so two requests refreshing at once would sign
 * this tab out (D-038).
 */
export function createQuranIdStore({
  local,
  fetch: send = (input, init) => fetch(input, init),
  onExpired,
}: Options): QuranIdStore {
  let tail: Promise<unknown> = Promise.resolve();
  let expired = false;
  // The list as the account last answered it, so a toggle knows whether to add or remove. Every
  // bookmark answer replaces it, so a change made elsewhere is only briefly missed.
  let bookmarks: string[] | null = null;

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(task);
    tail = run.catch(() => undefined);
    return run;
  }

  function expire(): never {
    if (!expired) {
      expired = true;
      onExpired();
    }
    throw new Error('Quran ID session expired');
  }

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    const write = init.method !== undefined && init.method !== 'GET';
    // Every write is JSON, even a DELETE with no body: the server's CSRF rule checks for it.
    const headers: HeadersInit = write ? { 'content-type': 'application/json' } : {};
    for (let attempt = 0; ; attempt += 1) {
      if (expired) expire();
      const response = await send(path, { ...init, headers, cache: 'no-store', credentials: 'same-origin' });
      if (response.ok) return response;
      const code = response.status === 401 ? await errorCode(response) : null;
      if (code === 'refresh_failed' && attempt === 0) {
        await wait(RETRY_AFTER_REFRESH_MS);
        continue;
      }
      if (code === 'refresh_failed' || code === 'signed_out') expire();
      throw new Error(`Quran ID request failed (${response.status})`);
    }
  }

  function call<S extends z.ZodType>(path: string, schema: S, init?: RequestInit): Promise<z.output<S>> {
    return enqueue(async () => schema.parse(await (await request(path, init)).json()));
  }

  function callEmpty(path: string, init: RequestInit): Promise<void> {
    return enqueue(async () => {
      await request(path, init);
    });
  }

  function body(value: object): Pick<RequestInit, 'body'> {
    return { body: JSON.stringify(value) };
  }

  const byKey = (key: string) => `?key=${encodeURIComponent(key)}`;

  function noteText(text: string): string {
    const trimmed = text.trim();
    if (trimmed.length < NOTE_MIN_LENGTH) throw new Error('Note too short for Quran ID');
    return trimmed;
  }

  async function postBookmark(key: string): Promise<string[]> {
    const response = await request('/api/user/bookmarks', { method: 'POST', ...body({ key }) });
    const { keys } = keysAnswer.parse(await response.json());
    bookmarks = keys;
    return keys;
  }

  async function fetchBookmarks(): Promise<string[]> {
    const { keys } = keysAnswer.parse(await (await request('/api/user/bookmarks')).json());
    bookmarks = keys;
    return keys;
  }

  return {
    getBookmarks() {
      return enqueue(fetchBookmarks);
    },
    toggleBookmark(key) {
      return enqueue(async () => {
        const known = bookmarks ?? (await fetchBookmarks());
        if (!known.includes(key)) return (await postBookmark(key)).includes(key);
        const response = await request(`/api/user/bookmarks${byKey(key)}`, { method: 'DELETE' });
        const { keys } = keysAnswer.parse(await response.json());
        bookmarks = keys;
        return keys.includes(key);
      });
    },
    addBookmark(key) {
      return enqueue(async () => {
        await postBookmark(key);
      });
    },
    async getLastSession() {
      return (await call('/api/user/reading-session', sessionAnswer)).session;
    },
    saveSession({ surah, ayah }) {
      return callEmpty('/api/user/reading-session', { method: 'POST', ...body({ surah, ayah }) });
    },
    async getNote(key) {
      return (await call(`/api/user/notes${byKey(key)}`, noteAnswer)).note;
    },
    async getLatestNote() {
      return (await call('/api/user/notes?latest=1', noteAnswer)).note;
    },
    async getAllNotes() {
      return (await call('/api/user/notes/all', notesAnswer)).notes;
    },
    async saveNote(key, text) {
      const init = { method: 'PUT', ...body({ key, text: noteText(text) }) };
      return (await call('/api/user/notes', savedNoteAnswer, init)).note;
    },
    async appendNote(key, text) {
      const init = { method: 'POST', ...body({ key, text: noteText(text) }) };
      return (await call('/api/user/notes', savedNoteAnswer, init)).note;
    },
    deleteNote(key) {
      return callEmpty(`/api/user/notes${byKey(key)}`, { method: 'DELETE' });
    },
    getReadSurahs: () => local.getReadSurahs(),
    markSurahRead: (surah) => local.markSurahRead(surah),
    unmarkSurahRead: (surah) => local.unmarkSurahRead(surah),
    getGoal: () => local.getGoal(),
    getPrefs: () => local.getPrefs(),
    setPrefs: (patch) => local.setPrefs(patch),
    getSeenMoments: () => local.getSeenMoments(),
    markMomentSeen: (surah) => local.markMomentSeen(surah),
  };
}
