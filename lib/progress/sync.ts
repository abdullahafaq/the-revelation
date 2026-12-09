import { fitsQuranId } from './note-limits.ts';
import type { QuranIdStore } from './quran-id-store.ts';
import type { Note, ProgressStore, ReadingSession } from './types.ts';

/** `rv:v1:sync:<account>` = `'offered'`: the sync sheet is offered once per account on this device. */
export const SYNC_OFFERED_PREFIX = 'rv:v1:sync:';

export interface SyncSide {
  bookmarks: string[];
  session: ReadingSession | null;
  notes: Note[];
}

/** What this device has that the account lacks: only ever added, never written over. */
export type SyncPlan = SyncSide;

export interface SyncCounts {
  bookmarks: number;
  notes: number;
  session: 0 | 1;
}

export interface SyncResult {
  done: SyncCounts;
  failed: SyncCounts;
}

/** The writes sync may make: each one adds, none removes or edits. */
type SyncTarget = Pick<QuranIdStore, 'addBookmark' | 'appendNote' | 'saveSession'>;

/**
 * Bookmarks are a union. The session goes across only if it is newer and at another verse. A note
 * is appended beside whatever the verse has, unless the account already holds the same text there.
 * A note Quran ID would refuse (too short or too long) stays on this device, or it would be offered
 * again forever.
 */
export function planSync(local: SyncSide, remote: SyncSide): SyncPlan {
  const remoteBookmarks = new Set(remote.bookmarks);
  const held = new Set(remote.notes.map((note) => `${note.key}\n${note.text.trim()}`));
  // The same verse is never planned, whatever the times say: a device clock running fast would
  // otherwise keep offering a place the account already has.
  const samePlace =
    local.session !== null &&
    remote.session !== null &&
    local.session.surah === remote.session.surah &&
    local.session.ayah === remote.session.ayah;
  const newer =
    local.session !== null &&
    !samePlace &&
    (remote.session === null || Date.parse(local.session.at) > Date.parse(remote.session.at));
  return {
    bookmarks: [...new Set(local.bookmarks)].filter((key) => !remoteBookmarks.has(key)),
    session: newer ? local.session : null,
    notes: local.notes.filter(
      (note) => fitsQuranId(note.text) && !held.has(`${note.key}\n${note.text.trim()}`),
    ),
  };
}

/** One side of the check, read in full: a failed read rejects rather than look like "nothing". */
export async function readSyncSide(
  store: Pick<ProgressStore, 'getBookmarks' | 'getLastSession' | 'getAllNotes'>,
): Promise<SyncSide> {
  const [bookmarks, session, notes] = await Promise.all([
    store.getBookmarks(),
    store.getLastSession(),
    store.getAllNotes(),
  ]);
  return { bookmarks, session, notes };
}

export function isEmptyPlan(plan: SyncPlan): boolean {
  return plan.bookmarks.length === 0 && plan.session === null && plan.notes.length === 0;
}

/** Tries each write on its own, in order, so one failure never stops the rest. */
async function settle(writes: (() => Promise<unknown>)[]): Promise<{ done: number; failed: number }> {
  let done = 0;
  for (const write of writes) {
    try {
      await write();
      done += 1;
    } catch {
      // Counted as failed below; the sheet names what didn't go across.
    }
  }
  return { done, failed: writes.length - done };
}

/**
 * Writes the plan through the Quran ID store, so it is queued like any other request. It only adds:
 * never a toggle, an edit or a delete on the account.
 */
export async function applySync(plan: SyncPlan, store: SyncTarget): Promise<SyncResult> {
  const bookmarks = await settle(plan.bookmarks.map((key) => () => store.addBookmark(key)));
  const notes = await settle(plan.notes.map((note) => () => store.appendNote(note.key, note.text)));
  const { session } = plan;
  const sessions = await settle(session ? [() => store.saveSession(session)] : []);
  return {
    done: { bookmarks: bookmarks.done, notes: notes.done, session: sessions.done ? 1 : 0 },
    failed: { bookmarks: bookmarks.failed, notes: notes.failed, session: sessions.failed ? 1 : 0 },
  };
}
