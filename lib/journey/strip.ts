import type { JourneyMode } from './layout-types.ts';

/**
 * Each surah's place on the overview strip: a chapter's surahs spread evenly across its
 * [start, end) by their index. Only a scroll position, never shown as a date. Chapter bounds are
 * clamped to the strip, since content opens the first chapter at 0 and the last past 632 (gaps.ts).
 */
export function stopYears(
  chapters: readonly { start: number; end: number; surahs: readonly number[] }[],
): Map<number, number> {
  const [v0, v1] = stripRange('rev');
  const years = new Map<number, number>();
  for (const chapter of chapters) {
    const { surahs } = chapter;
    const start = Math.min(v1, Math.max(v0, chapter.start));
    const end = Math.min(v1, Math.max(start, chapter.end));
    surahs.forEach((n, i) => {
      years.set(n, start + ((end - start) * i) / surahs.length);
    });
  }
  return years;
}

/** Where the strip marks the Hijrah. */
export const HIJRAH_YEAR = 622;

/** The strip's two ends: 610–632 for revelation, juz 1–30, with the board's small margin. */
export function stripRange(mode: JourneyMode): [number, number] {
  return mode === 'rev' ? [609.9, 632.1] : [0.5, 30.5];
}

/** A strip value (a year, or a juz) as a fraction of the strip's width. */
export function stripFraction(value: number, mode: JourneyMode): number {
  const [v0, v1] = stripRange(mode);
  return Math.max(0, Math.min(1, (value - v0) / (v1 - v0)));
}

/** A label under the strip, at a place along it (0–1). */
export interface StripLabel {
  at: number;
  text: string;
  align: 'start' | 'middle' | 'end';
}

/** The board keeps the window visible however long the road is. */
const MIN_WINDOW_PCT = 1.6;

/** The strip's window over the part of the road in view, in percent of the strip. */
export function stripWindow(
  toStrip: (x: number) => number,
  x: number,
  viewW: number,
): { left: number; width: number } {
  const a = toStrip(x);
  const b = toStrip(x + viewW);
  return { left: a * 100, width: Math.max(MIN_WINDOW_PCT, (b - a) * 100) };
}
