export interface HijriDate {
  day: number;
  month: number;
  year: number;
}

export type Season = { ramadan: true; night: number; preview: boolean } | { ramadan: false };

const RAMADAN_MONTH = 9;

const CALENDAR = 'islamic-umalqura';

/** The Umm al-Qura date for `date` in the runtime's local time zone; null if the runtime lacks the calendar. */
// Built once: nextRamadan may ask for hundreds of days in a row. Rebuilt if Intl.DateTimeFormat
// itself is replaced (tests stand in a runtime without the calendar).
let cached: { ctor: typeof Intl.DateTimeFormat; format: Intl.DateTimeFormat } | null = null;

function umalqura(): Intl.DateTimeFormat {
  if (cached?.ctor !== Intl.DateTimeFormat) {
    const format = new Intl.DateTimeFormat(`en-u-ca-${CALENDAR}`, {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    cached = { ctor: Intl.DateTimeFormat, format };
  }
  return cached.format;
}

export function hijriDate(date: Date): HijriDate | null {
  try {
    const format = umalqura();
    // A runtime without the calendar silently falls back to Gregorian, where every September
    // would read as Ramadan.
    if (format.resolvedOptions().calendar !== CALENDAR) return null;
    const parts = format.formatToParts(date);
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const result = { day: read('day'), month: read('month'), year: read('year') };
    return Object.values(result).every(Number.isInteger) ? result : null;
  } catch {
    return null;
  }
}

/** The Hijri day (1–30) when it is Ramadan, else null. Night N is Hijri day N, as on the board. */
export function ramadanNight(date: Date): number | null {
  const hijri = hijriDate(date);
  return hijri && hijri.month === RAMADAN_MONTH ? hijri.day : null;
}

/** Preview forces Ramadan so the season can be seen out of season; its night follows today's Hijri day. */
export function seasonFor(date: Date, opts: { previewRamadan: boolean }): Season {
  if (opts.previewRamadan) {
    const day = hijriDate(date)?.day ?? 1;
    return { ramadan: true, night: Math.min(30, Math.max(1, day)), preview: true };
  }
  const night = ramadanNight(date);
  return night === null ? { ramadan: false } : { ramadan: true, night, preview: false };
}

export interface NextRamadan {
  /** Local midnight of the first day of Ramadan. */
  start: Date;
  year: number;
  /** Local calendar days from `date` to `start`; 0 on the first day itself. */
  days: number;
}

/** A Hijri year is at most 355 days, so the next 1 Ramadan is always within this many days. */
const MAX_DAYS_TO_RAMADAN = 400;

/** The next local day that is 1 Ramadan (today included), by the runtime's Umm al-Qura calendar; null without it. */
export function nextRamadan(date: Date): NextRamadan | null {
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()];
  for (let days = 0; days <= MAX_DAYS_TO_RAMADAN; days++) {
    // Noon, so a daylight-saving change can't move the day under us.
    const hijri = hijriDate(new Date(y, m, d + days, 12));
    if (!hijri) return null;
    if (hijri.month === RAMADAN_MONTH && hijri.day === 1) {
      return { start: new Date(y, m, d + days), year: hijri.year, days };
    }
  }
  return null;
}
