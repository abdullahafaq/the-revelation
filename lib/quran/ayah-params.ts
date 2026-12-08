import { getChapterMeta } from './chapters.ts';
import { parseRouteInt } from './route-params.ts';
import { SURAH_COUNT } from './verse-key.ts';

/** A real surah and an ayah within it from route params, or null for anything else. */
export function parseAyahParams(surah: string, ayah: string): { surah: number; ayah: number } | null {
  const s = parseRouteInt(surah, 1, SURAH_COUNT);
  const count = s === null ? undefined : getChapterMeta()[s - 1]?.versesCount;
  if (s === null || count === undefined) return null;
  const a = parseRouteInt(ayah, 1, count);
  return a === null ? null : { surah: s, ayah: a };
}
