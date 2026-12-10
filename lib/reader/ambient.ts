import type { JourneyMode } from '../journey/layout-types.ts';
import { PREF_LIMITS } from '../progress/local-store.ts';
import type { SurahLink } from './types.ts';

/** Sleep timer durations in minutes; 0 means Off. */
export const SLEEP_OPTIONS = [0, 15, 30, 60] as const;
export type SleepOption = (typeof SLEEP_OPTIONS)[number];

/** Volume fade-out window at the end of a sleep timer, in milliseconds. */
export const SLEEP_FADE_MS = 10_000;

/** Quiet pause before moving on to the next surah in ambient mode. */
export const NEXT_SURAH_DELAY_MS = 3000;

/** Idle window before ambient controls fade away. */
export const AMBIENT_IDLE_MS = 3000;

/** Transient sessionStorage key for continuing ambient mode across a soft surah transition. */
const CONTINUE_KEY = 'rv:ambient:continue';
const CONTINUE_TTL_MS = 15_000;

/**
 * Next surah number in the chosen reading order, or null after the last surah
 * (110 An-Nasr in revelation order, 114 An-Nas in mushaf order).
 */
export function nextSurahInOrder(
  surah: number,
  order: JourneyMode,
  revelationOrder: readonly number[],
): number | null {
  if (order === 'juz') {
    return surah >= 1 && surah < 114 ? surah + 1 : null;
  }
  const index = revelationOrder.indexOf(surah);
  if (index === -1 || index + 1 >= revelationOrder.length) return null;
  return revelationOrder[index + 1] ?? null;
}

/** Picks the next surah link already loaded on ReaderData for the reader's chosen road order. */
export function nextAmbientSurah(
  order: JourneyMode,
  neighbours: { nextRevealed: SurahLink | null; nextMushaf: SurahLink | null },
): SurahLink | null {
  return order === 'juz' ? neighbours.nextMushaf : neighbours.nextRevealed;
}

/**
 * Volume level in [0, 1] for the sleep timer. Holds at 1 until the final `fadeMs`
 * window, then steps smoothly down to 0 so recitation fades out without audio DSP.
 */
export function sleepTimerVolume(remainingMs: number, fadeMs = SLEEP_FADE_MS): number {
  if (remainingMs <= 0) return 0;
  if (fadeMs <= 0 || remainingMs >= fadeMs) return 1;
  return Math.round((remainingMs / fadeMs) * 1000) / 1000;
}

/** Formats remaining sleep timer milliseconds as `m:ss`. */
export function formatSleepRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export interface FontFit {
  arabicPx: number;
  translationPx: number;
  long: boolean;
}

/**
 * Scales Arabic and translation sizes down within PREF_LIMITS so very long ayahs
 * (e.g. 2:282) stay legible without ever truncating Quran text (DESIGN.md §1).
 */
export function ambientFontFit(
  arabicLength: number,
  translationLength: number,
  baseArabicPx: number,
  baseTranslationPx: number,
): FontFit {
  const arMin = PREF_LIMITS.arabicSize.min;
  const arMax = PREF_LIMITS.arabicSize.max;
  const trMin = PREF_LIMITS.translationSize.min;
  const trMax = PREF_LIMITS.translationSize.max;

  const baseAr = Math.min(arMax, Math.max(arMin, baseArabicPx));
  const baseTr = Math.min(trMax, Math.max(trMin, baseTranslationPx));

  const weight = Math.max(arabicLength, Math.round(translationLength * 0.75));
  let factor = 1;
  if (weight > 700) factor = 0.72;
  else if (weight > 400) factor = 0.82;
  else if (weight > 220) factor = 0.9;

  const arabicPx = Math.max(arMin, Math.round(baseAr * factor));
  const translationPx = Math.max(trMin, Math.round(baseTr * factor));
  return { arabicPx, translationPx, long: weight > 220 };
}

/** Steps both Arabic and translation text sizes together within PREF_LIMITS. */
export function stepAmbientTextSize(
  current: { arabicSize: number; translationSize: number },
  dir: 1 | -1,
): { arabicSize: number; translationSize: number } {
  const ar = PREF_LIMITS.arabicSize;
  const tr = PREF_LIMITS.translationSize;
  return {
    arabicSize: Math.min(ar.max, Math.max(ar.min, current.arabicSize + dir * ar.step)),
    translationSize: Math.min(tr.max, Math.max(tr.min, current.translationSize + dir * tr.step)),
  };
}

/** Records a transient handoff so the next surah opens directly in ambient mode. */
export function markAmbientContinue(surah: number, storage: Storage | null = safeSessionStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(CONTINUE_KEY, JSON.stringify({ surah, at: Date.now() }));
  } catch {
    // Private browsing or disabled storage: ignore cleanly.
  }
}

/** Consumes a pending ambient continuation handoff for `surah`, if fresh. */
export function consumeAmbientContinue(
  surah: number,
  now = Date.now(),
  storage: Storage | null = safeSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(CONTINUE_KEY);
    if (!raw) return false;
    storage.removeItem(CONTINUE_KEY);
    const parsed = JSON.parse(raw) as { surah?: unknown; at?: unknown };
    return (
      parsed.surah === surah &&
      typeof parsed.at === 'number' &&
      now - parsed.at >= 0 &&
      now - parsed.at <= CONTINUE_TTL_MS
    );
  } catch {
    return false;
  }
}

function safeSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}
