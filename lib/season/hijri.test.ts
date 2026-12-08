import { describe, expect, it } from 'vitest';
import { hijriDate, ramadanNight, seasonFor } from './hijri';

// Local noon keeps the local calendar day stable in any time zone.
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('hijriDate', () => {
  it('matches the runtime Umm al-Qura calendar', () => {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatToParts(at(2026, 2, 18));
    const expected = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    expect(hijriDate(at(2026, 2, 18))).toEqual({
      day: expected('day'),
      month: expected('month'),
      year: expected('year'),
    });
  });

  it('puts 18 Feb 2026 on the first of Ramadan 1447', () => {
    expect(hijriDate(at(2026, 2, 18))).toEqual({ day: 1, month: 9, year: 1447 });
  });
});

describe('ramadanNight', () => {
  it('is the Hijri day during Ramadan', () => {
    expect(ramadanNight(at(2026, 2, 18))).toBe(1);
    expect(ramadanNight(at(2026, 3, 10))).toBe(21);
  });

  it('is null outside Ramadan', () => {
    expect(ramadanNight(at(2026, 2, 17))).toBeNull();
    expect(ramadanNight(at(2026, 12, 9))).toBeNull();
  });
});

describe('seasonFor', () => {
  it('reports Ramadan with its night', () => {
    expect(seasonFor(at(2026, 2, 20), { previewRamadan: false })).toEqual({
      ramadan: true,
      night: 3,
      preview: false,
    });
  });

  it('reports no season out of Ramadan', () => {
    expect(seasonFor(at(2026, 12, 9), { previewRamadan: false })).toEqual({ ramadan: false });
  });

  it("forces Ramadan in preview, using today's Hijri day", () => {
    const today = hijriDate(at(2026, 12, 9));
    expect(seasonFor(at(2026, 12, 9), { previewRamadan: true })).toEqual({
      ramadan: true,
      night: today?.day,
      preview: true,
    });
  });

  it('clamps the preview night to 1–30', () => {
    for (let d = 1; d <= 28; d++) {
      const season = seasonFor(at(2026, 12, d), { previewRamadan: true });
      expect(season.ramadan && season.night >= 1 && season.night <= 30).toBe(true);
    }
  });
});
