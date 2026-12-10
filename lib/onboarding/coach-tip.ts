/**
 * `rv:v1:coach-tip` (sessionStorage) = `{ surah, at }`: set when a /welcome card opens a surah, read
 * once by that surah's reader to show its one-time tip. The same hand-off as ambient's continue flag.
 */
const COACH_TIP_KEY = 'rv:v1:coach-tip';

/** Long enough for a slow first load of the surah page, short enough that a later visit never sees it. */
const COACH_TIP_TTL_MS = 60_000;

function safeSessionStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function markCoachTip(surah: number, storage: Storage | null = safeSessionStorage()): void {
  try {
    storage?.setItem(COACH_TIP_KEY, JSON.stringify({ surah, at: Date.now() }));
  } catch {
    // Storage refused: the reader simply opens without the tip.
  }
}

/** True once, on the surah a /welcome card opened, if it arrives promptly; the flag is gone after. */
export function consumeCoachTip(
  surah: number,
  now = Date.now(),
  storage: Storage | null = safeSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(COACH_TIP_KEY);
    if (!raw) return false;
    storage.removeItem(COACH_TIP_KEY);
    const parsed = JSON.parse(raw) as { surah?: unknown; at?: unknown };
    return (
      parsed.surah === surah &&
      typeof parsed.at === 'number' &&
      now - parsed.at >= 0 &&
      now - parsed.at <= COACH_TIP_TTL_MS
    );
  } catch {
    return false;
  }
}
