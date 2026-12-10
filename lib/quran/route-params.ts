import { HIDDEN_PAGES } from '../routes/hidden-pages.ts';

const CANONICAL_INT = /^(0|[1-9]\d*)$/;

/**
 * A route segment as an integer in [min, max], or null. Only the canonical spelling is accepted
 * ("2", never "02" or "2.0"), so each cached URL has exactly one form and junk never reaches QF.
 */
export function parseRouteInt(raw: string, min: number, max: number): number | null {
  if (!CANONICAL_INT.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

const AYAH_HASH_PREFIX = '#ayah-';

/** The fragment that opens a surah at an ayah (`/quran/2#ayah-142`); the verse rows carry that id. */
export function ayahHash(ayah: number): string {
  return `${AYAH_HASH_PREFIX}${ayah}`;
}

/** The ayah a `#ayah-N` fragment points at, or null when it isn't one or is past the surah's end. */
export function ayahFromHash(hash: string, versesCount: number): number | null {
  if (!hash.startsWith(AYAH_HASH_PREFIX)) return null;
  return parseRouteInt(hash.slice(AYAH_HASH_PREFIX.length), 1, versesCount);
}

/** The fragment that opens a surah's story sheet on arrival (`/quran/96#story`). */
const STORY_HASH = '#story';

export function isStoryHash(hash: string): boolean {
  return hash === STORY_HASH;
}

/** A surah in the reader, at an ayah when it isn't the first. */
export function readerHref(surah: number, ayah = 1): string {
  return ayah > 1 ? `/quran/${surah}${ayahHash(ayah)}` : `/quran/${surah}`;
}

/** A surah in the reader with its story sheet open. */
export function storyHref(surah: number): string {
  return `/quran/${surah}${STORY_HASH}`;
}

const NOTE_HASH_PREFIX = '#note-';

/** A surah in the reader with the Reflections sheet open on an ayah (`/quran/9#note-40`), where the note box is. */
export function noteHref(surah: number, ayah: number): string {
  return `/quran/${surah}${NOTE_HASH_PREFIX}${ayah}`;
}

/** The ayah a `#note-N` fragment points at, or null when it isn't one or is past the surah's end. */
export function noteFromHash(hash: string, versesCount: number): number | null {
  if (!hash.startsWith(NOTE_HASH_PREFIX)) return null;
  return parseRouteInt(hash.slice(NOTE_HASH_PREFIX.length), 1, versesCount);
}

const TAFSIR_HASH_PREFIX = '#tafsir-';

/** A surah in the reader with the Tafsir sheet open on an ayah (`/quran/2#tafsir-189`). */
export function tafsirHref(surah: number, ayah: number): string {
  return `/quran/${surah}${TAFSIR_HASH_PREFIX}${ayah}`;
}

/** The ayah a `#tafsir-N` fragment points at, or null when it isn't one or is past the surah's end. */
export function tafsirFromHash(hash: string, versesCount: number): number | null {
  if (!hash.startsWith(TAFSIR_HASH_PREFIX)) return null;
  return parseRouteInt(hash.slice(TAFSIR_HASH_PREFIX.length), 1, versesCount);
}

/** One feeling's page. */
export function feelingHref(slug: string): string {
  return `${HIDDEN_PAGES.feelings}/${slug}`;
}

/** One dua's reading card on the /duas page: the page itself, with the dua's id as the fragment. */
export function duaHref(id: string): string {
  return `${HIDDEN_PAGES.duas}#${id}`;
}
