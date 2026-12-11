/**
 * The 23 years of revelation as the Moment's timeline draws them: Hira in 610, the Hijrah in 622,
 * the last revelation in 632 (the dates every sirah agrees on; DECISIONS D-120).
 */
export const REVELATION_START = 610;
export const HIJRAH = 622;
export const REVELATION_END = 632;

const SPAN = REVELATION_END - REVELATION_START;

/** Where a year sits along the timeline, 0–100. */
export function timelinePercent(year: number): number {
  const clamped = Math.min(REVELATION_END, Math.max(REVELATION_START, year));
  return ((clamped - REVELATION_START) / SPAN) * 100;
}

/** The share of the line that is Makkah, before the Hijrah. */
export const MAKKAH_PERCENT = timelinePercent(HIJRAH);

/**
 * The year a moment names, for the timeline's marker: `~617`, `610`, `c. 615` or `622–624` (the
 * first year). Null when the text names no year inside the 23 years, so no marker is drawn.
 */
export function momentYear(text: string): number | null {
  const match = /\b(6[0-4]\d)\b/.exec(text);
  if (!match?.[1]) return null;
  const year = Number(match[1]);
  return year >= REVELATION_START && year <= REVELATION_END ? year : null;
}
