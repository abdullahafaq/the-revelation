import { isEmptyPlan, SYNC_OFFERED_PREFIX, type SyncPlan } from '@/lib/progress/sync';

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
