import type { ReflectFeed, ReflectKind, Tafsir } from '@/lib/qf/types';

export type SheetTab = 'tafsir' | ReflectKind;

/** Our own routes answer these; the guards keep a broken or cached-odd body from crashing the sheet. */
export function isTafsir(value: unknown): value is Tafsir {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Tafsir;
  return typeof v.resourceName === 'string' && Array.isArray(v.verseKeys) && Array.isArray(v.paragraphs);
}

export function isReflectFeed(value: unknown): value is ReflectFeed {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as ReflectFeed;
  return Array.isArray(v.posts) && typeof v.total === 'number' && typeof v.moreUrl === 'string';
}

export function sheetUrl(surah: number, ayah: number, tab: SheetTab): string {
  return tab === 'tafsir' ? `/api/tafsir/${surah}/${ayah}` : `/api/reflect/${surah}/${ayah}/${tab}`;
}

/**
 * "68:1–7" when one tafsir passage explains several ayahs of a surah together, else null.
 * Ibn Kathir groups neighbouring ayahs; keys from another surah are never mixed in.
 */
export function coveredRange(verseKeys: readonly string[]): string | null {
  const ayahs: number[] = [];
  let surah: string | null = null;
  for (const key of verseKeys) {
    const [s, a] = key.split(':');
    const n = Number(a);
    if (!s || !Number.isInteger(n) || n < 1) continue;
    if (surah === null) surah = s;
    if (s === surah) ayahs.push(n);
  }
  if (surah === null || ayahs.length < 2) return null;
  const from = Math.min(...ayahs);
  const to = Math.max(...ayahs);
  return from === to ? null : `${surah}:${from}–${to}`;
}
