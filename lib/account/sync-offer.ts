import { isEmptyPlan, SYNC_OFFERED_PREFIX, type SyncPlan, type SyncResult } from '@/lib/progress/sync';

const OFFERED = 'offered';

/** Unreadable storage counts as offered: with nowhere to remember a "Not now", the sheet would nag. */
export function wasOffered(storage: Storage | null, account: string): boolean {
  try {
    return storage === null || storage.getItem(`${SYNC_OFFERED_PREFIX}${account}`) !== null;
  } catch {
    return true;
  }
}

export function markOffered(storage: Storage | null, account: string): void {
  try {
    storage?.setItem(`${SYNC_OFFERED_PREFIX}${account}`, OFFERED);
  } catch {
    // Not remembered; wasOffered already treats unusable storage as offered.
  }
}

const checkedKey = (account: string) => `${SYNC_OFFERED_PREFIX}${account}:checked`;

/** The fingerprint of this device's side when a check last found nothing to bring, if any. */
export function checkedFingerprint(storage: Storage | null, account: string): string | null {
  try {
    return storage?.getItem(checkedKey(account)) ?? null;
  } catch {
    return null;
  }
}

/** Remembers a check that found nothing to bring; null forgets it, so the next load asks again. */
export function markChecked(storage: Storage | null, account: string, fingerprint: string | null): void {
  try {
    if (fingerprint === null) storage?.removeItem(checkedKey(account));
    else storage?.setItem(checkedKey(account), fingerprint);
  } catch {
    // Not remembered: the next load checks the account again, which costs reads, not correctness.
  }
}

/** What the profile's "Bring this device's progress across" row offers: nothing when the plan is empty. */
export function rowPlan(plan: SyncPlan): SyncPlan | null {
  return isEmptyPlan(plan) ? null : plan;
}

/** Where a sync that left something behind tells the reader to try again. */
export type RetryHint = 'profile' | 'later';

/**
 * The profile, only when its row will be there to tap: it shows only with a plan from the account,
 * so when Quran ID couldn't be checked (`null`) or nothing is left, it is "later" instead.
 */
export function retryHint(row: SyncPlan | null): RetryHint {
  return row === null || isEmptyPlan(row) ? 'later' : 'profile';
}

interface CheckInput {
  account: string;
  /** Goes up when a check that couldn't reach Quran ID should be tried again. */
  attempt: number;
  /** The profile's row is asking. */
  wanted: boolean;
  offered: boolean;
  /** The key of the check last started, if any. */
  started: string | null;
}

type CheckStep =
  | { kind: 'running' }
  | { kind: 'none' }
  | { kind: 'start'; key: string; trustFingerprint: boolean };

/**
 * Whether to start a check. One already started under the same key is left alone (Strict Mode, the
 * row asking again). The row asking makes a new key, so a load's check that trusted the fingerprint
 * (and skipped the account) is followed by one that reads it: the row never trusts an earlier
 * empty check.
 */
export function nextCheck({ account, attempt, wanted, offered, started }: CheckInput): CheckStep {
  const key = `${account}:${attempt}:${wanted ? 'row' : 'load'}`;
  if (started === key) return { kind: 'running' };
  if (offered && !wanted) return { kind: 'none' };
  return { kind: 'start', key, trustFingerprint: !wanted };
}

/**
 * What follows a sync. A run that stopped met an outage, so the account isn't asked again (it would
 * almost surely fail, and the sheet would wait on it): the row is hidden until it next appears and
 * reads the account. A run with nothing left behind needs no check either. Only a run where Quran ID
 * refused some items and took the rest is checked again, to show what is left.
 */
export function afterSync(result: SyncResult): 'recheck' | 'unreachable' | 'done' {
  if (result.stopped) return 'unreachable';
  const failed = result.failed.bookmarks + result.failed.notes + result.failed.session;
  return failed === 0 ? 'done' : 'recheck';
}
