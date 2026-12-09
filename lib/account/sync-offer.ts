import { SYNC_OFFERED_PREFIX } from '@/lib/progress/sync';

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
