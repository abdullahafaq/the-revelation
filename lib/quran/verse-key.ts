export const SURAH_COUNT = 114;

export interface VerseRange {
  surah: number;
  from: number;
  to: number;
}

const VERSE_KEY = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/;

/** Parses `68:4` or `68:1-7`. Returns null for anything that isn't a well-formed key. */
export function parseVerseKey(key: string): VerseRange | null {
  const match = VERSE_KEY.exec(key);
  if (!match) return null;
  const surah = Number(match[1]);
  const from = Number(match[2]);
  const to = match[3] === undefined ? from : Number(match[3]);
  if (surah < 1 || surah > SURAH_COUNT || from < 1 || to < from) return null;
  return { surah, from, to };
}

/**
 * Explains why a key is invalid, or returns null when it's fine. `ayahCounts` (surah → ayahs)
 * comes from the QF metadata snapshot; without it only the surah number and the shape are checked.
 */
export function verseKeyProblem(key: string, ayahCounts?: ReadonlyMap<number, number>): string | null {
  const range = parseVerseKey(key);
  if (!range) return `"${key}" is not a verse key like 68:4 or 68:1-7`;
  const count = ayahCounts?.get(range.surah);
  if (count !== undefined && range.to > count) {
    return `"${key}" goes past the end of surah ${range.surah} (${count} ayahs)`;
  }
  return null;
}
