import { MAKKAH_PERCENT } from '../reader/revelation-timeline.ts';

export const ACROSS_TABS = ['calls', 'themes', 'openings'] as const;
export type AcrossTab = (typeof ACROSS_TABS)[number];

export function parseAcrossTab(value: string | null | undefined): AcrossTab {
  if (value === 'themes' || value === 'openings') return value;
  return 'calls';
}

export interface SurahTimelineMeta {
  number: number;
  nameSimple: string;
  nameArabic: string;
  place: 'makkah' | 'madinah';
  revelationOrder: number;
  chapterId: number;
  /** 0–100 horizontal position on the 610–632 timeline. */
  percent: number;
}

/**
 * Place all 114 surahs along the 610–632 timeline: Makkan surahs span 0..MAKKAH_PERCENT in
 * revelation order, Madinan surahs span MAKKAH_PERCENT..100 in revelation order.
 */
export function buildSurahTimelineMap(
  surahs: ReadonlyArray<{
    number: number;
    nameSimple: string;
    nameArabic: string;
    place: 'makkah' | 'madinah';
    revelationOrder: number;
    chapterId: number;
  }>,
): Map<number, SurahTimelineMeta> {
  const makkan = surahs
    .filter((s) => s.place === 'makkah')
    .sort((a, b) => a.revelationOrder - b.revelationOrder);
  const madinan = surahs
    .filter((s) => s.place === 'madinah')
    .sort((a, b) => a.revelationOrder - b.revelationOrder);

  const map = new Map<number, SurahTimelineMeta>();
  const pad = 1.6;

  makkan.forEach((s, index) => {
    const t = makkan.length <= 1 ? 0.5 : index / (makkan.length - 1);
    const percent = pad + t * (MAKKAH_PERCENT - pad * 2);
    map.set(s.number, { ...s, percent });
  });

  madinan.forEach((s, index) => {
    const t = madinan.length <= 1 ? 0.5 : index / (madinan.length - 1);
    const percent = MAKKAH_PERCENT + pad + t * (100 - MAKKAH_PERCENT - pad * 2);
    map.set(s.number, { ...s, percent });
  });

  return map;
}

export interface CallsInsightCounts {
  mankindMakkah: number;
  mankindMadinah: number;
  believersMakkah: number;
  believersMadinah: number;
}

/** Count Makkah vs Madinah occurrences for "O mankind" and "O you who believe". */
export function computeCallsInsight(
  calls: ReadonlyArray<{ id: string; keys: readonly string[] }>,
  surahMap: ReadonlyMap<number, Pick<SurahTimelineMeta, 'place'>>,
): CallsInsightCounts {
  const counts: CallsInsightCounts = {
    mankindMakkah: 0,
    mankindMadinah: 0,
    believersMakkah: 0,
    believersMadinah: 0,
  };
  for (const call of calls) {
    if (call.id !== 'mankind' && call.id !== 'believers') continue;
    for (const key of call.keys) {
      const surah = Number(key.split(':')[0]);
      const place = surahMap.get(surah)?.place;
      if (!place) continue;
      if (call.id === 'mankind') {
        if (place === 'makkah') counts.mankindMakkah++;
        else counts.mankindMadinah++;
      } else {
        if (place === 'makkah') counts.believersMakkah++;
        else counts.believersMadinah++;
      }
    }
  }
  return counts;
}

/** Count theme verse occurrences per journey chapter era bucket (chapters 1..N). */
export function bucketThemeByEra(
  keys: readonly string[],
  surahMap: ReadonlyMap<number, Pick<SurahTimelineMeta, 'chapterId'>>,
  chapterIds: readonly number[],
): number[] {
  const indexByChapter = new Map<number, number>();
  chapterIds.forEach((id, i) => {
    indexByChapter.set(id, i);
  });
  const counts = Array.from({ length: chapterIds.length }, () => 0);
  for (const key of keys) {
    const surah = Number(key.split(':')[0]);
    const chapterId = surahMap.get(surah)?.chapterId;
    if (chapterId === undefined) continue;
    const idx = indexByChapter.get(chapterId);
    if (idx !== undefined) counts[idx] = (counts[idx] ?? 0) + 1;
  }
  return counts;
}

/** Build SVG polyline and area path strings for a bucketed sparkline. */
export function sparklinePaths(
  counts: readonly number[],
  width: number,
  height: number,
  padY = 6,
): { line: string; area: string; points: Array<{ x: number; y: number; value: number }> } {
  if (counts.length === 0) return { line: '', area: '', points: [] };
  const max = Math.max(1, ...counts);
  const usableH = Math.max(1, height - padY * 2);
  const step = counts.length === 1 ? 0 : width / (counts.length - 1);
  const points = counts.map((value, index) => {
    const x = Math.round(index * step * 10) / 10;
    const y = Math.round((height - padY - (value / max) * usableH) * 10) / 10;
    return { x, y, value };
  });
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  const first = points[0];
  const last = points.at(-1);
  const area = first && last ? `${line} L${last.x} ${height} L${first.x} ${height} Z` : '';
  return { line, area, points };
}
