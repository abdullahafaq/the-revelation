import type { JourneyMode } from '../journey/layout-types.ts';
import { PREF_LIMITS } from '../progress/local-store.ts';

/** Sleep timer choices: minutes, the end of the surah, or 0 for Off. */
export const SLEEP_OPTIONS = [0, 15, 30, 60, 'surah'] as const;
export type SleepOption = (typeof SLEEP_OPTIONS)[number];

/** Silence after each ayah, in seconds. */
export const AMBIENT_RESTS = [0, 2, 5] as const;
export type AmbientRest = (typeof AMBIENT_RESTS)[number];

/** What repeats: nothing, the ayah being recited, or the whole surah. */
export const AMBIENT_LOOPS = ['off', 'ayah', 'surah'] as const;
export type AmbientLoop = (typeof AMBIENT_LOOPS)[number];

/** Volume fade-out window at the end of a sleep timer, in milliseconds. */
export const SLEEP_FADE_MS = 10_000;

/** Quiet pause before moving on to the next surah in ambient mode: long enough to reach Cancel. */
export const NEXT_SURAH_DELAY_MS = 5000;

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

/**
 * Volume level in [0, 1] for the sleep timer. Holds at 1 until the final `fadeMs`
 * window, then steps smoothly down to 0 so recitation fades out without audio DSP.
 */
export function sleepTimerVolume(remainingMs: number, fadeMs = SLEEP_FADE_MS): number {
  if (remainingMs <= 0) return 0;
  if (fadeMs <= 0 || remainingMs >= fadeMs) return 1;
  return Math.round((remainingMs / fadeMs) * 1000) / 1000;
}

/** Close enough to the end of an ayah's last word to stop: less than one look at the clock away. */
const AYAH_DONE_MS = 40;
/** Wobble in the clock that doesn't mean a new ayah. */
const CLOCK_WOBBLE_MS = 160;

/**
 * Once the timer has run out, the ayah being recited finishes while its sound fades. `lastLeftMs`
 * is the previous reading: more time left than before means the ayah ended and another began.
 */
export function sleepFinish(
  leftMs: number,
  lastLeftMs: number,
  fadeMs: number,
): { done: boolean; volume: number } {
  if (leftMs <= AYAH_DONE_MS || leftMs > lastLeftMs + CLOCK_WOBBLE_MS) return { done: true, volume: 0 };
  return { done: false, volume: sleepTimerVolume(leftMs, fadeMs) };
}

/** What follows when the recitation reaches the end of the surah. Sleep wins over loop, loop over moving on. */
export function afterSurah(sleep: SleepOption, loop: AmbientLoop): 'stop' | 'repeat' | 'next' {
  if (sleep === 'surah') return 'stop';
  return loop === 'off' ? 'next' : 'repeat';
}

export type DayPart = 'dawn' | 'day' | 'sunset' | 'night';

/** The part of the day by the device's clock alone, for the Auto scene; no location is asked for. */
export function dayPart(hour: number): DayPart {
  if (hour >= 4 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

/** The Scene choice that follows the clock, beside 'surah' and the painting ids. */
export const AUTO_SCENE = 'auto';

/** From the brightness choice (percent): how much black goes over the painting, and the words' opacity. */
export function ambientDim(brightness: number): { shade: number; text: number } {
  const level = Math.min(1, Math.max(0, brightness / 100));
  const shade = Math.round((1 - level) * 100) / 100;
  // The words dim half as far as the painting, so they always gain on it and stay readable.
  return { shade, text: 1 - shade / 2 };
}

const SWIPE_MIN_PX = 48;
const TAP_MAX_PX = 10;
const TAP_MAX_MS = 400;

/**
 * A finger lifted after moving `dx`, `dy`: left is the next ayah, right the previous one, and a
 * still, short touch is a tap. Anything mostly vertical is left to scrolling.
 */
export function ambientGesture(dx: number, dy: number, ms: number): 'next' | 'prev' | 'tap' | null {
  if (Math.abs(dx) <= TAP_MAX_PX && Math.abs(dy) <= TAP_MAX_PX) return ms <= TAP_MAX_MS ? 'tap' : null;
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 'next' : 'prev';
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

/**
 * The largest scale from 1 to `max` that fits, in steps of a twentieth. Bigger words never fit where
 * smaller ones don't, so it halves the range each time instead of trying them all.
 */
export function largestFit(fits: (scale: number) => boolean, max: number): number {
  let low = 0;
  let high = Math.round((max - 1) * 20);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(1 + middle / 20)) low = middle;
    else high = middle - 1;
  }
  return 1 + low / 20;
}

/** The smallest the words get, in px: still readable when someone zooms all the way out. */
const LEAST_PX = { arabic: 18, translation: 12 };

/**
 * How much the words grow or shrink for a zoom of 50 to 200 percent, from their sizes at 100. Every
 * step changes them by the same amount: down to half, or to the smallest readable size if that comes
 * first, and up to `largest`, where the longest word still fits its line.
 */
export function ambientZoomScale(
  zoom: number,
  size: { arabicPx: number; translationPx: number },
  largest: number,
): number {
  const { min, max } = PREF_LIMITS.ambientZoom;
  if (zoom >= 100) return 1 + ((zoom - 100) / (max - 100)) * (largest - 1);
  const least = Math.min(
    1,
    Math.max(min / 100, LEAST_PX.arabic / size.arabicPx, LEAST_PX.translation / size.translationPx),
  );
  return 1 - ((100 - zoom) / (100 - min)) * (1 - least);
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
