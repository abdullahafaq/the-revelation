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

/**
 * A smooth SVG path through chart points (Catmull-Rom as cubic Béziers). Control points are clamped
 * to the data's own y range, so the curve never dips below the baseline or above the peak.
 */
export function smoothPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  const first = points[0];
  if (!first) return '';
  if (points.length < 3) return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const clamp = (y: number) => Math.min(hi, Math.max(lo, y));
  const r = (n: number) => Math.round(n * 10) / 10;
  let d = `M${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    if (!p0 || !p1 || !p2 || !p3) continue;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C${r(c1x)} ${r(c1y)} ${r(c2x)} ${r(c2y)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Index of the largest count (the first, on a tie); -1 when empty. */
export function peakIndex(counts: readonly number[]): number {
  let best = -1;
  counts.forEach((value, i) => {
    if (best === -1 || value > (counts[best] ?? 0)) best = i;
  });
  return best;
}

/** How many of a call's verses fall in Makkan and in Madinan surahs. */
export function splitByPlace(
  keys: readonly string[],
  surahMap: ReadonlyMap<number, { place: 'makkah' | 'madinah' }>,
): { makkah: number; madinah: number } {
  let makkah = 0;
  let madinah = 0;
  for (const key of keys) {
    const place = surahMap.get(Number(key.split(':')[0]))?.place;
    if (place === 'makkah') makkah += 1;
    else if (place === 'madinah') madinah += 1;
  }
  return { makkah, madinah };
}

export interface SurahMark {
  surah: number;
  keys: string[];
  percent: number;
  /** 0 on the line, then -1 / 1 above and below, so neighbouring marks never overlap. */
  lane: -1 | 0 | 1;
}

/**
 * One mark per surah for a call's verses, in timeline order. A mark closer than `gap` percent to the
 * last mark in its lane moves to the next free lane (on the line, above, below).
 */
export function surahMarks(
  keys: readonly string[],
  surahMap: ReadonlyMap<number, { percent: number }>,
  gap = 2.6,
): SurahMark[] {
  const bySurah = new Map<number, string[]>();
  for (const key of keys) {
    const surah = Number(key.split(':')[0]);
    if (!surahMap.has(surah)) continue;
    bySurah.set(surah, [...(bySurah.get(surah) ?? []), key]);
  }
  const marks = [...bySurah.entries()]
    .map(([surah, list]) => ({ surah, keys: list, percent: surahMap.get(surah)?.percent ?? 0 }))
    .sort((a, b) => a.percent - b.percent);
  const last: Record<string, number> = { '0': -Infinity, '-1': -Infinity, '1': -Infinity };
  return marks.map((m) => {
    const lane = ([0, -1, 1] as const).find((l) => m.percent - (last[String(l)] ?? -Infinity) >= gap) ?? 0;
    last[String(lane)] = m.percent;
    return { ...m, lane };
  });
}

interface Point {
  x: number;
  y: number;
}

/**
 * Where a tap belongs to the dot at `at`: the `size` square around it, cut halfway to each other dot,
 * so neighbouring areas meet and never overlap. Corners are measured from the square's top left.
 */
export function tapArea(at: Point, others: readonly Point[], size: number): Point[] {
  const half = size / 2;
  let area: Point[] = [
    { x: -half, y: -half },
    { x: half, y: -half },
    { x: half, y: half },
    { x: -half, y: half },
  ];
  for (const other of others) {
    const dx = other.x - at.x;
    const dy = other.y - at.y;
    // Below zero: nearer to this dot than to the other one.
    const side = (p: Point) => p.x * dx + p.y * dy - (dx * dx + dy * dy) / 2;
    area = area.flatMap((p, i) => {
      const next = area[(i + 1) % area.length] ?? p;
      const a = side(p);
      const b = side(next);
      const kept = a <= 0 ? [p] : [];
      if (a <= 0 === b <= 0) return kept;
      const t = a / (a - b);
      return [...kept, { x: p.x + (next.x - p.x) * t, y: p.y + (next.y - p.y) * t }];
    });
  }
  return area.map((p) => ({ x: p.x + half, y: p.y + half }));
}
