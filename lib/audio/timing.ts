import type { ChapterAudio } from '../qf/types.ts';

export interface Located {
  verseKey: string;
  /** QF's 1-based word position; null only for a verse that has no words at all. */
  word: number | null;
}

/**
 * Index of the last item starting at or before `ms`, or -1. Segments are assumed sorted
 * by start time, as QF sends them: sorting on every animation frame would defeat the point.
 */
function lastStartedBy(items: readonly { fromMs: number }[], ms: number): number {
  let low = 0;
  let high = items.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if ((items[mid]?.fromMs ?? Number.POSITIVE_INFINITY) <= ms) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

/** The verse and word to highlight at `ms`; gaps keep the earlier one lit so it never flickers off. */
export function locate(audio: ChapterAudio, ms: number): Located | null {
  const verse = audio.verses[lastStartedBy(audio.verses, ms)];
  if (!verse) return null;
  // Before the first word starts (a lead-in), light the first word rather than signalling "no timings".
  const word = verse.words[Math.max(0, lastStartedBy(verse.words, ms))] ?? null;
  return { verseKey: verse.key, word: word ? word.position : null };
}

export function seekMs(audio: ChapterAudio, verseKey: string): number | null {
  return audio.verses.find((v) => v.key === verseKey)?.fromMs ?? null;
}

export function adjacentVerse(audio: ChapterAudio, verseKey: string, dir: 1 | -1): string | null {
  const index = audio.verses.findIndex((v) => v.key === verseKey);
  if (index === -1) return null;
  return audio.verses[index + dir]?.key ?? null;
}

/**
 * Where the recitation can stop after an ayah without touching a word: QF's ayah edge often falls a
 * little after the next ayah's first word has begun, so this is the silence between the last word of
 * one and the first word of the next, and never before that last word has ended.
 */
export function ayahStopMs(audio: ChapterAudio, verseKey: string): number | null {
  const index = audio.verses.findIndex((v) => v.key === verseKey);
  const verse = audio.verses[index];
  if (!verse) return null;
  const nextWord = audio.verses[index + 1]?.words[0]?.fromMs ?? verse.toMs;
  const lastWordEnd = verse.words.at(-1)?.toMs ?? verse.toMs;
  return Math.max(lastWordEnd, Math.min(verse.toMs, nextWord));
}
