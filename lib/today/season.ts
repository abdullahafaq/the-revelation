import { hijriDate, nextRamadan, ramadanNight, seasonFor } from '../season/hijri.ts';
import type { SeasonPreview } from './preview.ts';

export type TodaySeason =
  | { kind: 'ramadan'; night: number; year: number; preview: boolean }
  | { kind: 'friday' }
  | { kind: 'countdown'; days: number; start: Date; year: number }
  | { kind: 'none' };

const FRIDAY = 5;

function countdown(date: Date): TodaySeason | null {
  const next = nextRamadan(date);
  return next ? { kind: 'countdown', days: next.days, start: next.start, year: next.year } : null;
}

/**
 * The season card for `date` (local time), as on the board: Ramadan, then Friday, then the
 * countdown to Ramadan within `countdownDays`, else none. A preview forces its kind.
 */
export function todaySeason(date: Date, countdownDays: number, preview?: SeasonPreview): TodaySeason {
  if (preview === 'normal') return { kind: 'none' };
  if (preview === 'friday') return { kind: 'friday' };
  if (preview === 'countdown') return countdown(date) ?? { kind: 'none' };

  const season = seasonFor(date, { previewRamadan: preview === 'ramadan' });
  if (season.ramadan) {
    // Out of season, a preview names the coming Ramadan, as the board shows "Ramadan 1448 · preview".
    const year = ramadanNight(date) === null ? nextRamadan(date)?.year : hijriDate(date)?.year;
    if (year !== undefined) return { kind: 'ramadan', night: season.night, year, preview: season.preview };
  }
  if (date.getDay() === FRIDAY) return { kind: 'friday' };
  const next = countdown(date);
  return next && next.kind === 'countdown' && next.days <= countdownDays ? next : { kind: 'none' };
}
