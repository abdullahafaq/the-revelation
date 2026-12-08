import { hijriDate } from '../season/hijri.ts';

export interface HijriParts {
  day: string;
  month: string;
  year: string;
}

/** "Tuesday 8 December 2026" in `locale`. */
export function gregorianLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** "8 December" in `locale`: the countdown's start and a note's date. */
export function dayMonthLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(date);
}

/**
 * The Umm al-Qura day, month name and year for the date line; null without the calendar (the line
 * then shows the Gregorian date alone). The numbers come from `hijriDate`, the month's name from Intl.
 */
export function hijriParts(date: Date, locale: string): HijriParts | null {
  const hijri = hijriDate(date);
  if (!hijri) return null;
  try {
    const month = new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, { month: 'long' }).format(date);
    return { day: String(hijri.day), month, year: String(hijri.year) };
  } catch {
    return null;
  }
}
