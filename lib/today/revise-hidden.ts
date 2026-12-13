import { localDay } from '../profile/overview.ts';
import { PROGRESS_KEYS } from '../progress/keys.ts';

/** Whether "Not today" was pressed on the Revise card earlier in this local day. */
export function isReviseHidden(storage: Storage | null, now: Date): boolean {
  try {
    return storage?.getItem(PROGRESS_KEYS.reviseHidden) === localDay(now);
  } catch {
    return false;
  }
}

/** Hides the Revise card until the reader's next local day. */
export function hideRevise(storage: Storage | null, now: Date): void {
  try {
    storage?.setItem(PROGRESS_KEYS.reviseHidden, localDay(now));
  } catch {
    // Not kept: the card still closes now, and returns on the next visit.
  }
}
