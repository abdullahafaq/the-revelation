import { fitsQuranId } from './note-limits.ts';
import { QuranIdRefusal, type QuranIdStore } from './quran-id-store.ts';
import type { Note, ProgressStore, ReadingSession } from './types.ts';

/**
 * `rv:v1:sync:<account>` = `'offered'`: the sync sheet is offered once per account on this device.
 * `rv:v1:sync:<account>:checked` = the fingerprint of this device's side when a check last found
 * nothing to bring.
 */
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
  /** Everything that didn't go across, whether it was tried or not. */
  failed: SyncCounts;
  /** Quran ID stopped answering, so the rest wasn't sent. */
  stopped: boolean;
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

type SyncSource = Pick<ProgressStore, 'getBookmarks' | 'getLastSession' | 'getAllNotes'>;

/** One side of the check, read in full: a failed read rejects rather than look like "nothing". */
export async function readSyncSide(store: SyncSource): Promise<SyncSide> {
  const [bookmarks, session, notes] = await Promise.all([
    store.getBookmarks(),
    store.getLastSession(),
    store.getAllNotes(),
  ]);
  return { bookmarks, session, notes };
}

/** How many writes the plan makes: one per bookmark and note, one for the session. */
export function planSize(plan: SyncPlan): number {
  return plan.bookmarks.length + plan.notes.length + (plan.session ? 1 : 0);
}

export function isEmptyPlan(plan: SyncPlan): boolean {
  return plan.bookmarks.length === 0 && plan.session === null && plan.notes.length === 0;
}

const NOTHING: SyncSide = { bookmarks: [], session: null, notes: [] };

/** True when this device holds nothing sync could send, whatever the account has: no need to ask it. */
export function nothingToBring(local: SyncSide): boolean {
  return isEmptyPlan(planSync(local, NOTHING));
}

/** cyrb53: a short, well-spread hash, enough to tell one device's progress from its next change. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * Names this device's side as it stands, the same whatever order it was read in, so a check that
 * found nothing to bring needn't ask the account again until something here changes.
 */
export function syncFingerprint(side: SyncSide): string {
  const canonical = JSON.stringify([
    [...new Set(side.bookmarks)].sort(),
    side.session && [side.session.surah, side.session.ayah, side.session.at],
    side.notes.map((note) => `${note.key}\n${note.text.trim()}`).sort(),
  ]);
  return hash(canonical);
}

export interface SyncCheck {
  plan: SyncPlan;
  /** This device's side when checked: kept with an empty plan, so the next load can skip the account. */
  fingerprint: string;
}

/**
 * The check, cheapest first: this device's side is read before the account's, and the account is
 * only asked when there is something here it might lack that wasn't already found to be there
 * (`known`, the fingerprint of the last check that found nothing to bring).
 */
export async function checkSync(
  local: SyncSource,
  remote: SyncSource,
  known: string | null,
): Promise<SyncCheck> {
  const mine = await readSyncSide(local);
  const fingerprint = syncFingerprint(mine);
  if (nothingToBring(mine) || fingerprint === known) return { plan: NOTHING, fingerprint };
  return { plan: planSync(mine, await readSyncSide(remote)), fingerprint };
}

interface Run {
  stopped: boolean;
  tried: number;
  total: number;
  onProgress: ((tried: number, total: number) => void) | undefined;
}

/**
 * Sends each write in order. One Quran ID refuses is counted and the next still goes; anything else
 * (an outage, no network, a lost session) stops the run, since every request after it would fail
 * the same way.
 */
async function settle(
  writes: (() => Promise<unknown>)[],
  run: Run,
): Promise<{ done: number; failed: number }> {
  let done = 0;
  for (const write of writes) {
    if (run.stopped) break;
    try {
      await write();
      done += 1;
    } catch (error) {
      if (!(error instanceof QuranIdRefusal)) run.stopped = true;
    }
    run.tried += 1;
    run.onProgress?.(run.tried, run.total);
  }
  return { done, failed: writes.length - done };
}

/**
 * Writes the plan through the Quran ID store, so it is queued like any other request. It only adds:
 * never a toggle, an edit or a delete on the account.
 */
export async function applySync(
  plan: SyncPlan,
  store: SyncTarget,
  onProgress?: (tried: number, total: number) => void,
): Promise<SyncResult> {
  const run: Run = { stopped: false, tried: 0, total: planSize(plan), onProgress };
  const bookmarks = await settle(
    plan.bookmarks.map((key) => () => store.addBookmark(key)),
    run,
  );
  const notes = await settle(
    plan.notes.map((note) => () => store.appendNote(note.key, note.text)),
    run,
  );
  const { session } = plan;
  const sessions = await settle(session ? [() => store.saveSession(session)] : [], run);
  return {
    done: { bookmarks: bookmarks.done, notes: notes.done, session: sessions.done ? 1 : 0 },
    failed: { bookmarks: bookmarks.failed, notes: notes.failed, session: sessions.failed ? 1 : 0 },
    stopped: run.stopped,
  };
}
