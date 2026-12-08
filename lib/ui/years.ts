// The 23 years section: one sticky stage, scrolled through five stops (Landing board).

/** The stops use the first 80% of the scroll; the rest dissolves into ivory. */
const SPAN = 0.8;
const DISSOLVE_FROM = 0.88;
const DISSOLVE_LENGTH = 0.11;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Which stop is showing at `progress` (0–1 through the section). */
export function stopIndex(progress: number, stops: number): number {
  return Math.min(stops - 1, Math.floor(Math.min(0.999, clamp01(progress) / SPAN) * stops));
}

/** How far the ivory dissolve at the end has risen (0–1). */
export function dissolveAmount(progress: number): number {
  return clamp01((progress - DISSOLVE_FROM) / DISSOLVE_LENGTH);
}

/** Where the timeline's gold fill reaches, in percent, moving through the years between stops. */
export function timelinePercent(progress: number, years: readonly number[]): number {
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined || last === first) return 0;
  const stops = years.length;
  if (stopIndex(progress, stops) >= stops - 1) return 100;
  const along = clamp01(progress / SPAN) * stops;
  const k = Math.min(stops - 1, Math.floor(along));
  const from = years[k] ?? first;
  const to = years[Math.min(stops - 1, k + 1)] ?? last;
  const year = from + (to - from) * (along - k);
  return clamp01((year - first) / (last - first)) * 100;
}

/** Where a stop sits on the timeline, in percent of the years. */
export function yearPercent(year: number, years: readonly number[]): number {
  const first = years[0] ?? year;
  const last = years.at(-1) ?? year;
  return last === first ? 0 : ((year - first) / (last - first)) * 100;
}

/** The scroll fraction that lands just inside stop `index` (a timeline dot's target). */
export function stopProgress(index: number, stops: number): number {
  return (index / stops) * SPAN + 0.08;
}

/** The stats count up with this curve. */
export function easeOutCubic(t: number): number {
  return 1 - (1 - clamp01(t)) ** 3;
}
