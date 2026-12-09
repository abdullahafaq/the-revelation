import { describe, expect, it } from 'vitest';
import { stopYears } from './strip.ts';

const chapters = [
  { start: 610, end: 613, surahs: [96, 68, 73] },
  { start: 613, end: 615, surahs: [74, 1] },
  { start: 615, end: 622, surahs: [111, 81, 87, 92] },
];

describe('stopYears', () => {
  it('places every surah once', () => {
    expect(stopYears(chapters).size).toBe(9);
  });

  it('rises strictly along revelation order', () => {
    const years = stopYears(chapters);
    const order = chapters.flatMap((c) => c.surahs).map((n) => years.get(n) ?? Number.NaN);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1] ?? 0);
  });

  it('keeps each surah inside its chapter, starting at its first year', () => {
    const years = stopYears(chapters);
    expect(years.get(96)).toBe(610);
    for (const c of chapters) {
      for (const n of c.surahs) {
        expect(years.get(n)).toBeGreaterThanOrEqual(c.start);
        expect(years.get(n)).toBeLessThan(c.end);
      }
    }
  });
});
