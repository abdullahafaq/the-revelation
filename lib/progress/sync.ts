import { NOTE_MIN_LENGTH } from './quran-id-store.ts';
import type { Note, ProgressStore, ReadingSession } from './types.ts';

/** `rv:v1:sync:<account>` = `'offered'`: the sync sheet is offered once per account on this device. */
export const SYNC_OFFERED_PREFIX = 'rv:v1:sync:';

export interface SyncSide {
  bookmarks: string[];
  session: ReadingSession | null;
  notes: Note[];
}

/** What this device has that the account lacks: only ever added, never written over. */
type SyncPlan = SyncSide;

interface Counts {
  bookmarks: number;
  notes: number;
  session: 0 | 1;
}

/**
 * Bookmarks are a union. The session goes across only if it is newer. A note goes across only to
 * a verse the account has no note on (so the same note is never sent twice): the account keeps one
 * note per verse, and saving onto a verse that has one would write over it.
 */
export function planSync(local: SyncSide, remote: SyncSide): SyncPlan {
  const remoteBookmarks = new Set(remote.bookmarks);
  const remoteNotes = new Set(remote.notes.map((note) => note.key));
  const newer =
    local.session !== null &&
    (remote.session === null || Date.parse(local.session.at) > Date.parse(remote.session.at));
  return {
    bookmarks: [...new Set(local.bookmarks)].filter((key) => !remoteBookmarks.has(key)),
    session: newer ? local.session : null,
    notes: local.notes.filter(
      (note) => note.text.trim().length >= NOTE_MIN_LENGTH && !remoteNotes.has(note.key),
    ),
  };
}

export function isEmptyPlan(plan: SyncPlan): boolean {
  return plan.bookmarks.length === 0 && plan.session === null && plan.notes.length === 0;
}

async function settle(tasks: (() => Promise<boolean>)[]): Promise<{ done: number; failed: number }> {
  let done = 0;
  for (const task of tasks) {
    if (await task().catch(() => false)) done += 1;
  }
  return { done, failed: tasks.length - done };
}

/**
 * Re-reads the account's bookmarks first, so a toggle can only ever add. A toggle that removes one
 * after all (another tab added it in between) is put back at once.
 */
async function addBookmarks(keys: string[], store: ProgressStore): Promise<{ done: number; failed: number }> {
  if (keys.length === 0) return { done: 0, failed: 0 };
  let present: Set<string>;
  try {
    present = new Set(await store.getBookmarks());
  } catch {
    return { done: 0, failed: keys.length };
  }
  return settle(
    keys.map((key) => async () => {
      if (present.has(key)) return true;
      return (await store.toggleBookmark(key)) || store.toggleBookmark(key);
    }),
  );
}

/**
 * Writes the plan through `store` (the Quran ID store, so it is queued like any other write). Each
 * item is tried on its own: one failure never stops the rest.
 */
export async function applySync(
  plan: SyncPlan,
  store: ProgressStore,
): Promise<{ done: Counts; failed: Counts }> {
  const bookmarks = await addBookmarks(plan.bookmarks, store);
  const notes = await settle(
    plan.notes.map((note) => async () => {
      await store.saveNote(note.key, note.text);
      return true;
    }),
  );
  const { session } = plan;
  const sessions = await settle(
    session
      ? [
          async () => {
            await store.saveSession(session);
            return true;
          },
        ]
      : [],
  );
  return {
    done: { bookmarks: bookmarks.done, notes: notes.done, session: sessions.done ? 1 : 0 },
    failed: { bookmarks: bookmarks.failed, notes: notes.failed, session: sessions.failed ? 1 : 0 },
  };
}
