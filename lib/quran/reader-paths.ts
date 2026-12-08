// Which reader URLs can exist. proxy.ts answers every other one with the 404 page before any
// route renders, so a bot walking made-up URLs never creates a cache entry (each one would be a
// KV write, D-031). Reads meta.json directly, without zod, to keep the proxy bundle small.

import { QURAN_INDEX_HIDDEN_ROOT } from './index-route.ts';
import meta from './meta.json' with { type: 'json' };
import { pagesFor } from './paging.ts';
import { parseRouteInt } from './route-params.ts';
import { SURAH_COUNT } from './verse-key.ts';

/** Generous: QF's chapter-reciter ids are small integers; the handler checks the real list. */
const MAX_RECITER_ID = 100_000;

const versesCount = new Map(meta.chapters.map((c) => [c.number, c.versesCount]));

const KINDS: ReadonlySet<string> = new Set(['lessons', 'reflections']);

function isAyah(surahPart: string, ayahPart: string): boolean {
  const surah = parseRouteInt(surahPart, 1, SURAH_COUNT);
  const count = surah === null ? undefined : versesCount.get(surah);
  return count !== undefined && parseRouteInt(ayahPart, 1, count) !== null;
}

export function isReaderPath(pathname: string): boolean {
  const parts = pathname.replace(/\/$/, '').split('/').slice(1);
  const [first = '', second = '', a = '', b = '', c = ''] = parts;
  if (first === 'quran' && parts.length === 2) return parseRouteInt(second, 1, SURAH_COUNT) !== null;
  if (first !== 'api') return false;
  if (second === 'reflect') return parts.length === 5 && isAyah(a, b) && KINDS.has(c);
  if (parts.length !== 4) return false;
  if (second === 'tafsir') return isAyah(a, b);
  if (second === 'verses') {
    const surah = parseRouteInt(a, 1, SURAH_COUNT);
    const count = surah === null ? undefined : versesCount.get(surah);
    return count !== undefined && parseRouteInt(b, 1, pagesFor(count)) !== null;
  }
  if (second === 'audio') {
    return parseRouteInt(a, 1, MAX_RECITER_ID) !== null && parseRouteInt(b, 1, SURAH_COUNT) !== null;
  }
  return false;
}

/** The hidden route behind the /quran rewrite is not a public URL; proxy.ts 404s any direct request. */
export function isHiddenIndexPath(pathname: string): boolean {
  return pathname === QURAN_INDEX_HIDDEN_ROOT || pathname.startsWith(`${QURAN_INDEX_HIDDEN_ROOT}/`);
}
