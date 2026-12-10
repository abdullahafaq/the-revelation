import { z } from 'zod';
import { latinDigits } from '@/lib/quran/normalise';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { matchSurahs } from './match';
import type { SearchChapter } from './types';

const JUZ_COUNT = 30;
const MIN_WORD_QUERY = 3;
export const MAX_SEARCH_QUERY = 100;

/** Shared zod schema for `/api/search?q=` and `/search?q=`. */
export const searchQuerySchema = z.string().trim().min(1).max(MAX_SEARCH_QUERY);

const SURAH_PREFIX_RE = /^(?:surah|sura|surat|chapter|سورة)\s+/i;
const JUZ_RE = /^(?:juz|j|para)\s*(\d{1,2})$/i;
const VERSE_RE = /^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/;
const SURAH_NUM_RE = /^(\d{1,3})$/;
// Matches "Al-Baqarah 255", "baqarah:255", "البقرة 255": a non-numeric name followed by an ayah number.
const NAMED_VERSE_RE = /^(.+?)\s*[:\s]\s*(\d{1,3})$/;
const HAS_LETTER = /\p{L}/u;

export type ParsedQuery =
  | { kind: 'empty' }
  | { kind: 'juz'; juz: number }
  | { kind: 'verse'; surah: number; ayah: number }
  | { kind: 'surah_number'; surah: number }
  | { kind: 'named_verse'; nameQuery: string; ayah: number; raw: string }
  | { kind: 'text'; raw: string };

/**
 * Classifies a search box string into the most specific direct navigation intent before falling
 * back to text search. Leading surah words ("surah 18", "chapter 18", "سورة 18") and Arabic-Indic
 * or Persian digits are normalised first.
 */
export function parseQuery(input: string): ParsedQuery {
  const trimmed = input.trim();
  if (trimmed === '') return { kind: 'empty' };

  const normalised = latinDigits(trimmed).replace(SURAH_PREFIX_RE, '').trim();
  if (normalised === '') return { kind: 'text', raw: trimmed };

  const juzMatch = JUZ_RE.exec(normalised);
  if (juzMatch) {
    const juz = Number(juzMatch[1]);
    if (juz >= 1 && juz <= JUZ_COUNT) return { kind: 'juz', juz };
  }

  const verseMatch = VERSE_RE.exec(normalised);
  if (verseMatch) {
    const surah = Number(verseMatch[1]);
    const ayah = Number(verseMatch[2]);
    if (surah >= 1 && surah <= SURAH_COUNT && ayah >= 1) {
      return { kind: 'verse', surah, ayah };
    }
  }

  const surahMatch = SURAH_NUM_RE.exec(normalised);
  if (surahMatch) {
    const surah = Number(surahMatch[1]);
    if (surah >= 1 && surah <= SURAH_COUNT) return { kind: 'surah_number', surah };
  }

  const namedMatch = NAMED_VERSE_RE.exec(normalised);
  if (namedMatch) {
    const nameQuery = (namedMatch[1] ?? '').trim();
    const ayah = Number(namedMatch[2]);
    if (HAS_LETTER.test(nameQuery) && !/^(?:juz|j|para)$/i.test(nameQuery) && ayah >= 1) {
      return { kind: 'named_verse', nameQuery, ayah, raw: trimmed };
    }
  }

  return { kind: 'text', raw: normalised };
}

/**
 * If a `named_verse` query matches no known surah once chapters are loaded, re-parses it as plain
 * text so QF word search still runs.
 */
export function resolveParsedQuery(
  parsed: ParsedQuery,
  chapters: readonly SearchChapter[] | null,
  aliases?: Readonly<Record<string, number>>,
): ParsedQuery {
  if (parsed.kind !== 'named_verse' || chapters === null) return parsed;
  return matchSurahs(chapters, parsed.nameQuery, 1, aliases).length > 0
    ? parsed
    : { kind: 'text', raw: parsed.raw };
}

/** Whether the query should hit QF Search for translation words (3+ chars, not a direct key/juz). */
export function shouldSearchWords(parsed: ParsedQuery): boolean {
  return (
    parsed.kind === 'text' && parsed.raw.length >= MIN_WORD_QUERY && parsed.raw.length <= MAX_SEARCH_QUERY
  );
}
