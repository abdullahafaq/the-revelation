export interface HijriDate {
  day: number;
  month: number;
  year: number;
}

export type Season = { ramadan: true; night: number; preview: boolean } | { ramadan: false };

const RAMADAN_MONTH = 9;

const CALENDAR = 'islamic-umalqura';

/** The Umm al-Qura date for `date` in the runtime's local time zone; null if the runtime lacks the calendar. */
export function hijriDate(date: Date): HijriDate | null {
  try {
    const format = new Intl.DateTimeFormat(`en-u-ca-${CALENDAR}`, {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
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
