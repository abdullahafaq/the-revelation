import { ACCOUNT_SEEN_KEY } from '../account/seen.ts';
import { PROGRESS_KEYS } from '../progress/keys.ts';

/**
 * `rv:v1:welcomed` = `'1'`: this device has left /welcome once (a start, Skip or sign-in), so the
 * landing page's buttons go straight into the app (D-102).
 */
export const WELCOMED_KEY = 'rv:v1:welcomed';

/** Progress only someone already using the site has; prefs alone don't count, /welcome writes them. */
const USAGE_KEYS = [
  PROGRESS_KEYS.read,
  PROGRESS_KEYS.bookmarks,
  PROGRESS_KEYS.session,
  PROGRESS_KEYS.notes,
  PROGRESS_KEYS.goal,
] as const;

const EMPTY_VALUES = new Set(['', '[]', '{}', 'null']);

function holdsData(raw: string | null): boolean {
  return raw !== null && !EMPTY_VALUES.has(raw.trim());
}

/** Only the flag itself; `hasBeenWelcomed` is the question pages ask. */
export function getWelcomed(storage: Storage | null): boolean {
  try {
    return storage?.getItem(WELCOMED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWelcomed(storage: Storage | null): void {
  try {
    storage?.setItem(WELCOMED_KEY, '1');
  } catch {
    // Not kept: the landing page offers /welcome once more, which is harmless.
  }
}

/** Profile's "Delete this device's data" forgets the welcome too, so the device starts fresh. */
export function clearWelcomed(storage: Storage | null): void {
  try {
    storage?.removeItem(WELCOMED_KEY);
  } catch {
    // Storage refused: the flag stays, and the landing page keeps its usual links.
  }
}

/**
 * Whether the landing page should skip /welcome: the flag is set, the device was last seen signed
 * in, or it already holds reading progress (people who use the site never see onboarding). No
 * storage, or storage that throws, counts as welcomed, so nobody can be sent round in a loop.
 */
export function hasBeenWelcomed(storage: Storage | null): boolean {
  if (!storage) return true;
  try {
    if (storage.getItem(WELCOMED_KEY) === '1') return true;
    if (storage.getItem(ACCOUNT_SEEN_KEY) === 'in') return true;
    return USAGE_KEYS.some((key) => holdsData(storage.getItem(key)));
  } catch {
    return true;
  }
}
