import type { JourneyMode } from './layout-types.ts';

/**
 * Each surah's place on the overview strip: a chapter's surahs spread evenly across its
 * [start, end) by their index. Only a scroll position, never shown as a date.
 */
export function stopYears(
  chapters: readonly { start: number; end: number; surahs: readonly number[] }[],
): Map<number, number> {
  const years = new Map<number, number>();
  for (const { start, end, surahs } of chapters) {
    surahs.forEach((n, i) => {
      years.set(n, start + ((end - start) * i) / surahs.length);
    });
  }
  return years;
}

/** The strip's two ends: 610–632 for revelation, juz 1–30, with the board's small margin. */
export function stripRange(mode: JourneyMode): [number, number] {
  return mode === 'rev' ? [609.9, 632.1] : [0.5, 30.5];
}
