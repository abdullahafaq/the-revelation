import { localDay } from './overview.ts';

/** One reading day as the heatmap shows it. */
export interface DayActivity {
  /** Ayahs read that day; null when the source only knows the reader read something. */
  ayahs: number | null;
  /** Minutes read; null when the source has no time (this device keeps none). */
  minutes: number | null;
  /** Surahs this device marked read that day, in the order they were marked. */
  surahs: number[];
}

/** `YYYY-MM-DD` (the reader's local day) to what was read that day. */
export type DayLog = ReadonlyMap<string, DayActivity>;

/** A QF activity day, as `/api/user/activity-days` answers it. */
export interface QfActivityDay {
  date: string;
  versesRead?: number | undefined;
  secondsRead?: number | undefined;
}

/** The heatmap's five shades: 0 is no reading, 4 the deepest gold. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

/**
 * This device's read surahs as days, bucketed by the reader's local day (as This week does). A
 * day's ayahs are the read surahs' ayah counts; `ayahCounts` is indexed by surah number minus one.
 */
export function deviceDayLog(
  read: Readonly<Record<number, string>>,
  ayahCounts: readonly number[],
): Map<string, DayActivity> {
  const marked = Object.entries(read)
    .map(([surah, time]) => ({ surah: Number(surah), at: new Date(time) }))
    .filter((entry) => !Number.isNaN(entry.at.getTime()))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const log = new Map<string, DayActivity>();
  for (const { surah, at } of marked) {
    const day = localDay(at);
    const entry = log.get(day) ?? { ayahs: 0, minutes: null, surahs: [] };
    entry.surahs.push(surah);
    entry.ayahs = (entry.ayahs ?? 0) + (ayahCounts[surah - 1] ?? 0);
    log.set(day, entry);
  }
  return log;
}

/**
 * Signed in: Quran ID's days, with this device's read surahs beside them. A day Quran ID knows
 * takes its ayahs and minutes from there (QF counts in the reader's zone, so its dates are already
 * local); a day only this device knows keeps the device's. QF may send a day with no counts.
 */
export function mergeQfDays(device: DayLog, qfDays: readonly QfActivityDay[]): Map<string, DayActivity> {
  const log = new Map<string, DayActivity>(device);
  for (const day of qfDays) {
    const date = day.date.slice(0, 10);
    const verses = day.versesRead ?? 0;
    const seconds = day.secondsRead ?? 0;
    if (verses <= 0 && seconds <= 0) continue;
    log.set(date, {
      ayahs: verses > 0 ? Math.round(verses) : null,
      minutes: seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : null,
      surahs: device.get(date)?.surahs ?? [],
    });
  }
  return log;
}

/** The board's shades by ayahs read: up to 10, 30, 80, then more. A day read with no count is the first. */
export function heatLevel(day: DayActivity | undefined): HeatLevel {
  if (!day) return 0;
  const ayahs = day.ayahs ?? 0;
  if (ayahs <= 10) return 1;
  if (ayahs <= 30) return 2;
  if (ayahs <= 80) return 3;
  return 4;
}

interface HeatCell {
  date: string;
  /** False for the days of the first and last weeks that fall in the year before or after. */
  inYear: boolean;
  future: boolean;
  today: boolean;
}

export interface YearGrid {
  /** Seven rows, Monday first; each row has a cell per week column. */
  rows: HeatCell[][];
  weeks: number;
  /** The week column each month starts in, January first (0 to 11). */
  months: { month: number; column: number }[];
}

const DAY_MS = 86_400_000;

/**
 * A calendar year as week columns from Monday (the board): 53 or 54 columns, so every day of the
 * year has a cell. Dates are built from local midnight and counted by calendar day, so a
 * daylight-saving change never shifts a cell.
 */
export function yearGrid(year: number, now: Date): YearGrid {
  const jan1 = new Date(year, 0, 1);
  const lead = (jan1.getDay() + 6) % 7;
  const days = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS);
  const weeks = Math.ceil((lead + days) / 7);
  const today = localDay(now);
  const rows = Array.from({ length: 7 }, (_, weekday) =>
    Array.from({ length: weeks }, (_, week) => {
      const date = localDay(new Date(year, 0, 1 - lead + week * 7 + weekday));
      return {
        date,
        inYear: date.startsWith(`${year}-`),
        future: date > today,
        today: date === today,
      };
    }),
  );
  const months = Array.from({ length: 12 }, (_, month) => {
    const dayOfYear = Math.round((Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / DAY_MS);
    return { month, column: Math.floor((lead + dayOfYear) / 7) };
  });
  return { rows, weeks, months };
}

/** Reading days and ayahs in one calendar year (the line beside the heading). */
export function yearTotals(log: DayLog, year: number): { days: number; ayahs: number } {
  let days = 0;
  let ayahs = 0;
  for (const [date, day] of log) {
    if (!date.startsWith(`${year}-`)) continue;
    days += 1;
    ayahs += day.ayahs ?? 0;
  }
  return { days, ayahs };
}

/**
 * The earliest year the reader can step back to. It is the earliest year with reading anywhere
 * we have looked; signed in, Quran ID may hold older years we haven't asked for, so while the
 * earliest one we asked about had reading, one more year back is offered.
 */
export function earliestYear(
  now: Date,
  device: DayLog,
  qfYears: ReadonlyMap<number, boolean>,
  signedIn: boolean,
): number {
  let earliest = now.getFullYear();
  for (const date of device.keys()) earliest = Math.min(earliest, Number(date.slice(0, 4)));
  if (!signedIn) return earliest;
  for (const [year, hadReading] of qfYears) if (hadReading) earliest = Math.min(earliest, year);
  const oldestAsked = Math.min(...qfYears.keys());
  return qfYears.get(oldestAsked) && oldestAsked <= earliest ? oldestAsked - 1 : earliest;
}

/** The cell the arrow keys move to, skipping days that can't be opened; null at an edge. */
export function moveFocus(
  grid: YearGrid,
  from: { row: number; column: number },
  key: string,
): { row: number; column: number } | null {
  const open = (row: number, column: number) => {
    const cell = grid.rows[row]?.[column];
    return cell?.inYear === true && !cell.future;
  };
  // Walk the days in order (down a column, then the next column), as the calendar runs.
  const index = (row: number, column: number) => column * 7 + row;
  const at = (i: number) => ({ row: i % 7, column: Math.floor(i / 7) });
  const last = grid.weeks * 7 - 1;
  const step = (start: number, by: number): { row: number; column: number } | null => {
    for (let i = start + by; i >= 0 && i <= last; i += by) {
      const cell = at(i);
      if (open(cell.row, cell.column)) return cell;
    }
    return null;
  };
  const here = index(from.row, from.column);
  switch (key) {
    case 'ArrowUp':
      return step(here, -1);
    case 'ArrowDown':
      return step(here, 1);
    case 'ArrowLeft':
      return step(here, -7);
    case 'ArrowRight':
      return step(here, 7);
    case 'Home':
      return step(-1, 1);
    case 'End':
      return step(last + 1, -1);
    default:
      return null;
  }
}

/** Which line a day's tooltip and detail use, from what its source knows. */
export type DayDetail = 'none' | 'read' | 'ayahs' | 'minutes' | 'youRead';

export function dayDetail(day: DayActivity | undefined): DayDetail {
  if (!day) return 'none';
  if (day.ayahs !== null && day.minutes !== null) return 'read';
  if (day.ayahs !== null) return 'ayahs';
  if (day.minutes !== null) return 'minutes';
  return 'youRead';
}

/** Clamps a centred tooltip's x position so it stays inside the scroller's visible band. */
export function clampTipX(
  x: number,
  tipWidth: number,
  scrollLeft: number,
  clientWidth: number,
  margin = 4,
): number {
  const half = tipWidth / 2;
  const min = scrollLeft + margin + half;
  const max = scrollLeft + clientWidth - margin - half;
  if (min > max) return scrollLeft + clientWidth / 2;
  return Math.max(min, Math.min(max, x));
}
