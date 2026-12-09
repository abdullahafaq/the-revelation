import type en from '@/content/copy/en.json';
import type { SyncCounts, SyncPlan, SyncResult } from '@/lib/progress/sync';
import { fill } from '@/lib/text/template';

export type AccountCopy = (typeof en)['account'];

/** The sync sheet's templates, from the `account` copy group. */
export type SyncText = Pick<
  AccountCopy,
  | 'syncBookmarkOne'
  | 'syncBookmarkMany'
  | 'syncNoteOne'
  | 'syncNoteMany'
  | 'syncSessionOffer'
  | 'syncSessionResult'
  | 'syncOfferJoin'
  | 'syncResultJoin'
  | 'syncResultDone'
  | 'syncResultFailed'
  | 'syncResultBoth'
  | 'syncResultStopped'
  | 'syncResultNothing'
>;

/** Copy is trimmed, so a separator lives in a `{a} · {b}` template rather than as " · ". */
function joined(parts: string[], template: string): string {
  const [first = '', ...rest] = parts;
  return rest.reduce((a, b) => fill(template, { a, b }), first);
}

function counted(n: number, one: string, many: string): string[] {
  if (n === 0) return [];
  return [n === 1 ? one : fill(many, { n })];
}

function items(counts: SyncCounts, t: SyncText): string[] {
  return [
    ...counted(counts.bookmarks, t.syncBookmarkOne, t.syncBookmarkMany),
    ...counted(counts.notes, t.syncNoteOne, t.syncNoteMany),
    ...(counts.session ? [t.syncSessionResult] : []),
  ];
}

/** "3 bookmarks · 2 notes · Continue at 68:4": what this device would bring across. */
export function offerLine(plan: SyncPlan, t: SyncText): string {
  const { session } = plan;
  const parts = [
    ...counted(plan.bookmarks.length, t.syncBookmarkOne, t.syncBookmarkMany),
    ...counted(plan.notes.length, t.syncNoteOne, t.syncNoteMany),
    ...(session ? [fill(t.syncSessionOffer, { key: `${session.surah}:${session.ayah}` })] : []),
  ];
  return joined(parts, t.syncOfferJoin);
}

function total(counts: SyncCounts): number {
  return counts.bookmarks + counts.notes + counts.session;
}

/**
 * What went across, then what didn't, so a partial failure is never reported as success. A run
 * Quran ID stopped answering partway through is told as how far it got.
 */
export function resultLine(result: SyncResult, t: SyncText): string {
  const done = items(result.done, t);
  if (done.length === 0) return t.syncResultNothing;
  if (result.stopped) {
    const n = total(result.done);
    return fill(t.syncResultStopped, { n, total: n + total(result.failed) });
  }
  const failed = items(result.failed, t);
  const brought = fill(t.syncResultDone, { items: joined(done, t.syncResultJoin) });
  if (failed.length === 0) return brought;
  const left = fill(t.syncResultFailed, { items: joined(failed, t.syncResultJoin) });
  return fill(t.syncResultBoth, { done: brought, failed: left });
}
