import { z } from 'zod';
import { pageOfAyah } from '../quran/paging.ts';

// Only the two fields the snippet needs; anything else in the response is ignored.
const versePage = z.object({
  verses: z.array(z.object({ number: z.int(), translation: z.string() })),
});

/** The cached verse-page route that holds `ayah` (D-031); Today never adds a route of its own. */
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
