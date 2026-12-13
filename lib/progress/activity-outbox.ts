import { parseVerseKey } from '../quran/verse-key.ts';
import { mergeAyahs, type ReadingBatch } from '../reader/reading-activity.ts';
import { ACTIVITY_RANGES_MAX, ACTIVITY_SECONDS_MAX } from './activity-limits.ts';

/** One request's worth of reading, and the reader's day it was read on. */
interface Parcel {
  day: string;
  seconds: number;
  ranges: string[];
}

/**
 * Reading waiting to go to the account, merged until it does. QF needs both seconds and ayahs in
 * every batch and credits it to the day it arrives, so time with no new ayah waits for the next one,
 * and anything left from an earlier day is dropped rather than counted on the wrong one.
 */
export function createActivityOutbox(today: () => string) {
  let day = today();
  let seconds = 0;
  const ayahs = new Map<number, Set<number>>();

  function hold(surah: number, numbers: Iterable<number>): void {
    const known = ayahs.get(surah) ?? new Set<number>();
    for (const ayah of numbers) known.add(ayah);
    if (known.size > 0) ayahs.set(surah, known);
  }

  function startDay(): void {
    const now = today();
    if (now === day) return;
    day = now;
    seconds = 0;
    ayahs.clear();
  }

  function addSeconds(more: number): void {
    seconds = Math.min(ACTIVITY_SECONDS_MAX, seconds + more);
  }

  return {
    add(batch: ReadingBatch): void {
      startDay();
      addSeconds(batch.seconds);
      hold(batch.surah, batch.ayahs);
    },
    ready: () => seconds >= 1 && ayahs.size > 0,
    /** Takes what one request can carry; ranges past its limit stay for the next. */
    take(): Parcel | null {
      if (seconds < 1 || ayahs.size === 0) return null;
      const all = [...ayahs].flatMap(([surah, numbers]) => mergeAyahs(surah, numbers));
      const parcel = { day, seconds, ranges: all.slice(0, ACTIVITY_RANGES_MAX) };
      seconds = 0;
      ayahs.clear();
      for (const key of all.slice(ACTIVITY_RANGES_MAX)) restore(key);
      return parcel;
    },
    /** For a parcel the account clearly did not save. */
    putBack(parcel: Parcel): void {
      startDay();
      if (parcel.day !== day) return;
      addSeconds(parcel.seconds);
      for (const key of parcel.ranges) restore(key);
    },
  };

  function restore(key: string): void {
    const range = parseVerseKey(key);
    if (!range) return;
    hold(
      range.surah,
      Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i),
    );
  }
}
