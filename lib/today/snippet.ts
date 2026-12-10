import { z } from 'zod';
import { pageOfAyah } from '../quran/paging.ts';

// Only the two fields the snippet needs; anything else in the response is ignored.
const versePage = z.object({
  verses: z.array(z.object({ number: z.int(), translation: z.string() })),
});

/** The verse-page route that holds `ayah` (D-039); Today never adds a route of its own. */
export function snippetUrl(surah: number, ayah: number): string {
  return `/api/verses/${surah}/${pageOfAyah(ayah)}`;
}

/** The translation of `ayah` from a `/api/verses` response, or null if it isn't there. */
export function snippetFrom(body: unknown, ayah: number): string | null {
  const parsed = versePage.safeParse(body);
  if (!parsed.success) return null;
  const text = parsed.data.verses.find((v) => v.number === ayah)?.translation.trim();
  return text ? text : null;
}

const verseTextPage = z.object({
  verses: z.array(z.object({ number: z.int(), text: z.string(), translation: z.string() })),
});

export interface VerseText {
  arabic: string;
  translation: string;
}

/**
 * Every ayah's Arabic and translation from a `/api/verses` response, by ayah number; an ayah missing
 * either is left out. Null for a body that isn't a verse page.
 */
export function verseTextsFrom(body: unknown): Map<number, VerseText> | null {
  const parsed = verseTextPage.safeParse(body);
  if (!parsed.success) return null;
  const texts = new Map<number, VerseText>();
  for (const verse of parsed.data.verses) {
    const arabic = verse.text.trim();
    const translation = verse.translation.trim();
    if (arabic && translation) texts.set(verse.number, { arabic, translation });
  }
  return texts;
}
