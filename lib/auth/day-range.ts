import 'server-only';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60_000;
/** A leap year, both ends counted. */
const MAX_DAYS = 366;

/** Midnight UTC of a real `YYYY-MM-DD` date, or null (`2026-02-30` would roll over, so it is refused). */
function dayStart(value: string): number | null {
  if (!DAY.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value ? null : ms;
}

/** `from` and `to` as a range of real dates, in order and at most 366 days long, or null. */
export function parseDayRange(from: string | null, to: string | null): { from: string; to: string } | null {
  if (!from || !to) return null;
  const start = dayStart(from);
  const end = dayStart(to);
  if (start === null || end === null || end < start) return null;
  return (end - start) / DAY_MS + 1 > MAX_DAYS ? null : { from, to };
}
