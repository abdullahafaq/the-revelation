import { normaliseLatin, stripArabicArticle, stripArabicMarks } from '@/lib/quran/normalise';
import type { SearchChapter } from './types';

const MIN_FUZZY_LEN = 5;
const TWO_EDIT_LEN = 9;

/**
 * Optimal string alignment distance (insertions, deletions, substitutions and adjacent transpositions),
 * returning early once it is guaranteed to exceed `max`.
 */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) (dp[i] as number[])[0] = i;
  for (let j = 0; j < cols; j++) (dp[0] as number[])[j] = j;

  for (let i = 1; i < rows; i++) {
    let rowMin = max + 1;
    const prevRow = dp[i - 1] as number[];
    const curRow = dp[i] as number[];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min((prevRow[j] ?? 0) + 1, (curRow[j - 1] ?? 0) + 1, (prevRow[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, ((dp[i - 2] as number[])[j - 2] ?? 0) + 1);
      }
      curRow[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > max) return max + 1;
  }
  return (dp[a.length] as number[])[b.length] ?? max + 1;
}

const ARABIC_CHAR = /[\u0600-\u06FF]/;
// People type the article with a space or no hyphen ("Al yaseen", "an nas"), unlike QF's "An-Nas".
const QUERY_ARTICLE = /^(?:al|an|ar|as|ash|at|ad|az|adh)[\s\-'’]+(?=\S)/i;

function aliasScore(
  surahNumber: number,
  latin: string,
  bareQuery: string,
  aliases?: Readonly<Record<string, number>>,
): number | null {
  if (!aliases || latin === '') return null;
  if (aliases[latin] === surahNumber || aliases[bareQuery] === surahNumber) return 0;
  if (latin.length >= 3) {
    for (const [alias, target] of Object.entries(aliases)) {
      if (target === surahNumber && (alias.startsWith(latin) || alias.startsWith(bareQuery))) return 1;
    }
  }
  return null;
}

function scoreSurah(
  chapter: SearchChapter,
  rawLower: string,
  latin: string,
  bareQuery: string,
  arabic: string,
  aliases?: Readonly<Record<string, number>>,
): number | null {
  const fromAlias = aliasScore(chapter.number, latin, bareQuery, aliases);
  if (fromAlias === 0) return 0;

  const full = normaliseLatin(chapter.name);
  const bare = normaliseLatin(stripArabicArticle(chapter.name));
  const meaning = chapter.meaning.toLowerCase();
  const arName = stripArabicMarks(chapter.arabic);

  if (latin !== '') {
    if (full === latin || bare === latin || bare === bareQuery) return 0;
    if (full.startsWith(latin) || bare.startsWith(latin) || bare.startsWith(bareQuery)) return 1;
  }
  if (fromAlias === 1) return 1;
  if (rawLower !== '') {
    if (meaning === rawLower) return 0;
    if (meaning.startsWith(rawLower)) return 1;
  }
  if (arabic !== '' && ARABIC_CHAR.test(arabic)) {
    if (arName === arabic) return 0;
    if (arName.startsWith(arabic)) return 1;
    if (arName.includes(arabic)) return 2;
  }

  if (latin.length >= 2 && (full.includes(latin) || bare.includes(latin))) return 2;
  if (rawLower.length >= 3 && meaning.includes(rawLower)) return 2;

  // Fuzzy match only against the bare name (without al-/an-/ash-…), never below 5 letters,
  // and at most 1 edit for 5–8 letters (2 for 9+).
  if (bareQuery.length >= MIN_FUZZY_LEN && bare.length >= MIN_FUZZY_LEN) {
    const maxDist = bareQuery.length >= TWO_EDIT_LEN && bare.length >= TWO_EDIT_LEN ? 2 : 1;
    const dist = editDistance(bareQuery, bare, maxDist);
    if (dist <= maxDist) return 3 + dist;
  }

  return null;
}

/** Ranks surahs against a free-text query (transliteration, aliases, English meaning, Arabic, small typos). */
export function matchSurahs(
  chapters: readonly SearchChapter[],
  query: string,
  limit = 8,
  aliases?: Readonly<Record<string, number>>,
): SearchChapter[] {
  const trimmed = query.trim();
  if (trimmed === '' || chapters.length === 0) return [];
  const rawLower = trimmed.toLowerCase();
  const latin = normaliseLatin(trimmed);
  const bareQuery = normaliseLatin(stripArabicArticle(trimmed).replace(QUERY_ARTICLE, ''));
  const arabic = stripArabicMarks(trimmed);

  const scored: { chapter: SearchChapter; score: number }[] = [];
  for (const chapter of chapters) {
    const score = scoreSurah(chapter, rawLower, latin, bareQuery, arabic, aliases);
    if (score !== null) scored.push({ chapter, score });
  }
  scored.sort((a, b) => a.score - b.score || a.chapter.number - b.chapter.number);
  return scored.slice(0, limit).map((entry) => entry.chapter);
}
