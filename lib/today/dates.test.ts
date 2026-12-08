import { afterEach, describe, expect, it, vi } from 'vitest';
import { hijriDate } from '../season/hijri.ts';
import { dayMonthLabel, gregorianLabel, hijriParts } from './dates.ts';

const date = new Date(2026, 11, 8, 20, 30);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('dates', () => {
  it("formats the Gregorian date in the content's locale", () => {
    expect(gregorianLabel(date, 'en-GB')).toBe(
      new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date),
    );
    expect(dayMonthLabel(date, 'en-GB')).toBe(
      new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(date),
    );
  });

  it('takes the Hijri numbers from hijriDate and a month name from Intl', () => {
    const parts = hijriParts(date, 'en-GB');
    expect(parts?.day).toBe(String(hijriDate(date)?.day));
    expect(parts?.year).toBe('1448');
    expect(parts?.month).toMatch(/\p{L}/u);
  });

  it('is null without the Umm al-Qura calendar', () => {
    const Real = Intl.DateTimeFormat;
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      ((_locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) =>
        new Real('en-u-ca-gregory', options)) as unknown as typeof Intl.DateTimeFormat,
    );
    expect(hijriParts(date, 'en-GB')).toBeNull();
  });
});
