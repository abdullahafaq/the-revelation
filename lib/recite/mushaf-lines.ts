export const MUSHAF_PAGES = 604;
const MUSHAF_LINES_PER_PAGE = 15;

interface RawMushafWord {
  position: number;
  charType: 'word' | 'end';
  text: string;
  lineNumber: number;
}

export interface RawMushafVerse {
  key: string;
  surah: number;
  ayah: number;
  juz: number;
  words: RawMushafWord[];
}

interface MushafWordItem {
  key: string;
  surah: number;
  ayah: number;
  position: number;
  charType: 'word' | 'end';
  text: string;
}

type MushafLine =
  | { lineNumber: number; kind: 'header'; surah: number }
  | { lineNumber: number; kind: 'bismillah'; surah: number }
  | { lineNumber: number; kind: 'words'; words: MushafWordItem[] };

export interface MushafPagePayload {
  page: number;
  juz: number;
  surahs: number[];
  /** True on pages 1 and 2, which are centred with fewer lines as in print. */
  centered: boolean;
  lines: MushafLine[];
}

/** Surahs that do NOT have a separate bismillah line before ayah 1: Al-Fatihah (1:1 is bismillah) and At-Tawbah (9). */
function hasBismillahPre(surah: number): boolean {
  return surah !== 1 && surah !== 9;
}

/**
 * Turns QF's `verses/by_page/{page}` (mushaf=2, 15-line KFGQPC Hafs Madani) into ordered lines:
 * surah header, bismillah, or words.
 *
 * Rules verified against QF live responses for pages 1, 2, 3, 50, 106, 187, 507, and 604:
 * - A surah's first ayah starting at line L leaves empty line(s) immediately above it:
 *   - Surah 1 or 9 (no bismillahPre): L - 1 is `header`.
 *   - Any other surah with L >= 3 and both L - 2 and L - 1 empty: L - 2 is `header`, L - 1 is `bismillah`.
 *   - Any other surah with L === 2 (e.g. page 507, where 47:1 starts at L2 because the header sat on p506 L15):
 *     L - 1 (L1) is `bismillah`.
 * - If line 15 is empty on a page that finishes a surah (when `versesCountFor` says the last ayah on the page
 *   is the final ayah of its surah, and the next surah <= 114 has a bismillah), line 15 is the next surah's `header`
 *   (e.g. page 506 line 15 for Surah 47).
 */
export function buildMushafPageLines(
  page: number,
  verses: readonly RawMushafVerse[],
  versesCountFor?: (surah: number) => number | undefined,
): MushafPagePayload {
  const wordsByLine = new Map<number, MushafWordItem[]>();
  const surahOrder: number[] = [];
  const seenSurah = new Set<number>();
  const surahStarts: Array<{ surah: number; firstLine: number }> = [];

  for (const v of verses) {
    if (!seenSurah.has(v.surah)) {
      seenSurah.add(v.surah);
      surahOrder.push(v.surah);
    }
    const firstWordLine = v.words[0]?.lineNumber;
    if (v.ayah === 1 && firstWordLine !== undefined) {
      surahStarts.push({ surah: v.surah, firstLine: firstWordLine });
    }
    for (const w of v.words) {
      const bucket = wordsByLine.get(w.lineNumber) ?? [];
      bucket.push({
        key: v.key,
        surah: v.surah,
        ayah: v.ayah,
        position: w.position,
        charType: w.charType,
        text: w.text,
      });
      wordsByLine.set(w.lineNumber, bucket);
    }
  }

  const lineMap = new Map<number, MushafLine>();
  for (const [lineNumber, words] of wordsByLine) {
    lineMap.set(lineNumber, { lineNumber, kind: 'words', words });
  }

  for (const { surah, firstLine } of surahStarts) {
    if (!hasBismillahPre(surah)) {
      const headerLine = firstLine - 1;
      if (headerLine >= 1 && !lineMap.has(headerLine)) {
        lineMap.set(headerLine, { lineNumber: headerLine, kind: 'header', surah });
      }
      continue;
    }

    const bismillahLine = firstLine - 1;
    const headerLine = firstLine - 2;
    if (bismillahLine >= 1 && !lineMap.has(bismillahLine)) {
      lineMap.set(bismillahLine, { lineNumber: bismillahLine, kind: 'bismillah', surah });
    }
    if (headerLine >= 1 && !lineMap.has(headerLine)) {
      lineMap.set(headerLine, { lineNumber: headerLine, kind: 'header', surah });
    }
  }

  // Handle a surah header sitting alone on line 15 before its bismillah on the next page's line 1 (e.g. p506 → p507).
  const lastVerse = verses.at(-1);
  if (
    page > 2 &&
    lastVerse &&
    versesCountFor &&
    !lineMap.has(MUSHAF_LINES_PER_PAGE) &&
    lastVerse.ayah === versesCountFor(lastVerse.surah) &&
    lastVerse.surah < 114
  ) {
    const nextSurah = lastVerse.surah + 1;
    if (hasBismillahPre(nextSurah)) {
      lineMap.set(MUSHAF_LINES_PER_PAGE, {
        lineNumber: MUSHAF_LINES_PER_PAGE,
        kind: 'header',
        surah: nextSurah,
      });
    }
  }

  const lines = [...lineMap.values()].sort((a, b) => a.lineNumber - b.lineNumber);
  const juz = verses[0]?.juz ?? 1;

  return {
    page,
    juz,
    surahs: surahOrder,
    centered: page === 1 || page === 2,
    lines,
  };
}
