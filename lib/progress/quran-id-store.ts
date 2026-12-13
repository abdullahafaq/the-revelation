import { z } from 'zod';
import type { SharedGoal } from '@/lib/goals/qf-goal';
import { localDay } from '../profile/overview.ts';
import type { ReadingBatch } from '../reader/reading-activity.ts';
import { NOT_SAVED } from './activity-limits.ts';
import { createActivityOutbox } from './activity-outbox.ts';
import { fitsQuranId } from './note-limits.ts';
import type { Note, ProgressStore, ReaderPrefs, ReadingSession } from './types.ts';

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
const goalAnswer = z.object({ hasGoal: z.boolean() });
const activityAnswer = z.object({
  days: z.array(
    z.object({
      date: z.string(),
      versesRead: z.number().optional(),
      secondsRead: z.number().optional(),
    }),
  ),
});
const errorAnswer = z.object({ error: z.string() });
const folderSchema = z.object({ id: z.string(), name: z.string(), count: z.number() });
const foldersAnswer = z.object({ folders: z.array(folderSchema), member: z.array(z.string()).optional() });
const folderAnswer = z.object({ folder: folderSchema });
const memberAnswer = z.object({ member: z.array(z.string()) });
const okAnswer = z.object({ ok: z.literal(true) });

/** One of the reader's quran.com collections, shown here as a folder of bookmarks. */
export type Folder = z.infer<typeof folderSchema>;
const accountPrefsAnswer = z.object({
  preferences: z.object({ reciterId: z.number().nullable(), translationId: z.number().nullable() }),
});

/** The reader settings quran.com also keeps. */
const ACCOUNT_PREFS = ['reciterId', 'translationId'] as const;

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Quran ID turned down this one item (a 4xx about what was sent, or a note it would not keep): the
 * next item may still go. Anything else (an outage, a rate limit, a refused write, no network)
 * would fail the next request too.
 */
export class QuranIdRefusal extends Error {
  override name = 'QuranIdRefusal';
}

/** Quran ID holds a goal the server could not find to change: the reader's choice stays on this device. */
export class GoalConflict extends Error {
  override name = 'GoalConflict';
}

/** The session predates the folders permission: signing in again grants it. */
export class FoldersNeedConsent extends Error {
  override name = 'FoldersNeedConsent';
}

/** Quran ID clearly did not save this write, so sending it again can't count it twice. */
class NotSaved extends Error {
  override name = 'NotSaved';
}

/** Statuses about the session, the write rule or the rate, not the item: the next request fares no better. */
const NOT_ABOUT_THE_ITEM = new Set([401, 403, 408, 429]);

function refusesItem(status: number): boolean {
  return status >= 400 && status < 500 && !NOT_ABOUT_THE_ITEM.has(status);
}

/**
 * Quran ID's own calls beyond `ProgressStore`. The sync's two writes only ever add, so it never removes or
 * writes over anything on the account. The goal's three are Profile's: they find, replace or remove
 * the account's one reading goal, behind the goal picker's confirm (D-056).
 */
export interface QuranIdStore extends ProgressStore {
  /** A POST whatever the account holds: never a remove, even if the verse appeared there meanwhile. */
  addBookmark(key: string): Promise<void>;
  /** A new note beside any the verse has, never an edit of one. */
  appendNote(key: string, text: string): Promise<Note>;
  hasAccountGoal(): Promise<boolean>;
  saveAccountGoal(goal: SharedGoal): Promise<void>;
  removeAccountGoal(): Promise<void>;
  /** Quran ID's reading days from `from` to `to` (`YYYY-MM-DD`, in the reader's zone), for the heatmap. */
  getActivityDays(from: string, to: string): Promise<z.output<typeof activityAnswer>['days']>;
  /**
   * Credits reading to today on the account (D-163). It never rejects: a batch Quran ID clearly did
   * not save goes with the next one, and one whose fate is unknown is dropped, never counted twice.
   */
  addReading(batch: ReadingBatch): Promise<void>;
  /** Every folder, A to Z; with a verse key, also the folders that verse is in. */
  getFolders(key?: string): Promise<{ folders: Folder[]; member: string[] }>;
  createFolder(name: string): Promise<Folder>;
  renameFolder(id: string, name: string): Promise<void>;
  /** The folder goes; its verses stay bookmarked. */
  deleteFolder(id: string): Promise<void>;
  getFolderKeys(id: string): Promise<string[]>;
  /** Puts the verse in the folder or takes it out, as asked; resolves to the folders it is in now. */
  setInFolder(id: string, key: string, inside: boolean): Promise<string[]>;
}

interface Options {
  /** Where everything Quran ID has no model for stays: read surahs, juz read, moments, prefs and goal. */
  local: ProgressStore;
  fetch?: Fetch;
  /** The session is gone for good: the provider signs out and swaps back to `local`. */
  onExpired: () => void;
  /** The reader's IANA zone; QF counts goal and activity days in it. */
  timeZone?: () => string;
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
  timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
}: Options): QuranIdStore {
  let tail: Promise<unknown> = Promise.resolve();
  let expired = false;
  // The reading place still waiting its turn: a newer one takes its slot instead of queueing behind
  // it, so a reader scrolling fast sends one POST for where they stopped, not one per verse.
  let waitingSession: { session: ReadingSession; sent: Promise<void> } | null = null;
  const outbox = createActivityOutbox(() => localDay(new Date()));
  // A send still waiting its turn takes whatever is added meanwhile.
  let readingWaits = false;
  let accountPrefs: Promise<void> | null = null;
  // Chosen here since this store began: a slower answer from the account never undoes them.
  const chosenHere = new Set<keyof ReaderPrefs>();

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
    // Every write is JSON, even a DELETE with no body: the server's CSRF rule checks for it. The zone
    // goes on every call: without it the server counts the reader's goal and activity days in UTC.
    const headers: Record<string, string> = { 'x-timezone': timeZone() };
    if (write) headers['content-type'] = 'application/json';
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
      if (response.status === 403 && (await errorCode(response)) === 'needs_consent') {
        throw new FoldersNeedConsent('Sign in again to use folders');
      }
      if (response.status === 409 && (await errorCode(response)) === 'goal_conflict') {
        throw new GoalConflict('Quran ID holds a goal that could not be updated');
      }
      const message = `Quran ID request failed (${response.status})`;
      if (response.status === 429 || (response.status === 503 && (await errorCode(response)) === NOT_SAVED)) {
        throw new NotSaved(message);
      }
      throw refusesItem(response.status) ? new QuranIdRefusal(message) : new Error(message);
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
  const folderPath = (id: string) => `/api/user/collections/${encodeURIComponent(id)}`;

  function noteText(text: string): string {
    if (!fitsQuranId(text)) throw new QuranIdRefusal('Note outside what Quran ID accepts');
    return text.trim();
  }

  async function bookmarkList(response: Response): Promise<string[]> {
    return keysAnswer.parse(await response.json()).keys;
  }

  function postBookmark(key: string): Promise<string[]> {
    return request('/api/user/bookmarks', { method: 'POST', ...body({ key }) }).then(bookmarkList);
  }

  return {
    getBookmarks() {
      return enqueue(() => request('/api/user/bookmarks').then(bookmarkList));
    },
    // The reader's intent, never a toggle: both writes are safe to repeat, so a list that is out of
    // date (another tab, quran.com) can't turn a tap into the opposite of what the button showed.
    setBookmark(key, bookmarked) {
      return enqueue(async () => {
        const keys = bookmarked
          ? await postBookmark(key)
          : await request(`/api/user/bookmarks${byKey(key)}`, { method: 'DELETE' }).then(bookmarkList);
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
    saveSession(session) {
      if (waitingSession) {
        waitingSession.session = session;
        return waitingSession.sent;
      }
      const slot = { session, sent: Promise.resolve() };
      waitingSession = slot;
      slot.sent = enqueue(async () => {
        // Started: from here a newer place queues on its own.
        waitingSession = null;
        const { surah, ayah } = slot.session;
        await request('/api/user/reading-session', { method: 'POST', ...body({ surah, ayah }) });
      });
      return slot.sent;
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
    setGoal: (goal) => local.setGoal(goal),
    getReadJuz: () => local.getReadJuz(),
    markJuzRead: (juz) => local.markJuzRead(juz),
    unmarkJuzRead: (juz) => local.unmarkJuzRead(juz),
    getSurahPositions: () => local.getSurahPositions(),
    saveSurahPosition: (surah, ayah) => local.saveSurahPosition(surah, ayah),
    async hasAccountGoal() {
      return (await call('/api/user/goal', goalAnswer)).hasGoal;
    },
    async saveAccountGoal(goal) {
      await call('/api/user/goal', goalAnswer, { method: 'PUT', ...body(goal) });
    },
    async removeAccountGoal() {
      await call('/api/user/goal', goalAnswer, { method: 'DELETE' });
    },
    async getActivityDays(from, to) {
      const range = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
      return (await call(`/api/user/activity-days${range}`, activityAnswer)).days;
    },
    async addReading(batch) {
      outbox.add(batch);
      if (readingWaits || !outbox.ready()) return;
      readingWaits = true;
      await enqueue(async () => {
        readingWaits = false;
        // Offline nothing would leave the device: keep it for when the reader is back.
        if (globalThis.navigator?.onLine === false) return;
        const parcel = outbox.take();
        if (!parcel) return;
        const { seconds, ranges } = parcel;
        try {
          // `keepalive`: the last batch goes as the page closes.
          const init = { method: 'POST', keepalive: true, ...body({ seconds, ranges }) };
          await request('/api/user/activity-days', init);
        } catch (error) {
          if (error instanceof NotSaved) outbox.putBack(parcel);
        }
      });
    },
    // quran.com's reciter and translation fill in what the reader hasn't chosen on this device: an
    // account that only holds quran.com's defaults never overrides a choice made here (D-108).
    async getPrefs() {
      accountPrefs ??= call('/api/user/preferences', accountPrefsAnswer)
        .then(async ({ preferences }) => {
          const saved = await local.getPrefs();
          const patch: Partial<ReaderPrefs> = {};
          for (const name of ACCOUNT_PREFS) {
            const value = preferences[name];
            if (value !== null && saved[name] === null && !chosenHere.has(name)) patch[name] = value;
          }
          if (Object.keys(patch).length > 0) await local.setPrefs(patch);
        })
        .catch(() => undefined);
      await accountPrefs;
      return local.getPrefs();
    },
    async setPrefs(patch) {
      const next = await local.setPrefs(patch);
      const update: { reciterId?: number; translationId?: number } = {};
      for (const name of ACCOUNT_PREFS) {
        if (patch[name] === undefined) continue;
        chosenHere.add(name);
        const value = patch[name];
        if (value !== null) update[name] = value;
      }
      // Saved to the account in the background: a failure leaves quran.com as it was, never the reader.
      if (Object.keys(update).length > 0) {
        void callEmpty('/api/user/preferences', { method: 'POST', ...body(update) }).catch(() => undefined);
      }
      return next;
    },
    async getFolders(key) {
      const answer = await call(`/api/user/collections${key ? byKey(key) : ''}`, foldersAnswer);
      return { folders: answer.folders, member: answer.member ?? [] };
    },
    async createFolder(name) {
      return (await call('/api/user/collections', folderAnswer, { method: 'POST', ...body({ name }) }))
        .folder;
    },
    async renameFolder(id, name) {
      await call(folderPath(id), okAnswer, { method: 'PATCH', ...body({ name }) });
    },
    async deleteFolder(id) {
      await call(folderPath(id), okAnswer, { method: 'DELETE' });
    },
    async getFolderKeys(id) {
      return (await call(folderPath(id), keysAnswer)).keys;
    },
    async setInFolder(id, key, inside) {
      const init = inside ? { method: 'POST', ...body({ key }) } : { method: 'DELETE' };
      const path = `${folderPath(id)}/verses${inside ? '' : byKey(key)}`;
      return (await call(path, memberAnswer, init)).member;
    },
    getSeenMoments: () => local.getSeenMoments(),
    markMomentSeen: (surah) => local.markMomentSeen(surah),
  };
}
