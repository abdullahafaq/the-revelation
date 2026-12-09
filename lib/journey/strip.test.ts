import { describe, expect, it } from 'vitest';
import { stopYears, stripFraction, stripRange, stripWindow } from './strip.ts';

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

describe('stripFraction', () => {
  it('maps the strip range to 0–1 and clamps outside it', () => {
    const [v0, v1] = stripRange('rev');
    expect(stripFraction(v0, 'rev')).toBe(0);
    expect(stripFraction(v1, 'rev')).toBe(1);
    expect(stripFraction((v0 + v1) / 2, 'rev')).toBeCloseTo(0.5);
    expect(stripFraction(v1 + 10, 'rev')).toBe(1);
    expect(stripFraction(-10, 'juz')).toBe(0);
  });
});

describe('stripWindow', () => {
  const toStrip = (x: number) => Math.max(0, Math.min(1, x / 10000));

  it('covers the part of the road in view, in percent', () => {
    const w = stripWindow(toStrip, 2000, 1000);
    expect(w.left).toBeCloseTo(20);
    expect(w.width).toBeCloseTo(10);
  });

  it('never gets thinner than the board minimum', () => {
    expect(stripWindow(toStrip, 9990, 5).width).toBe(1.6);
  });
});

describe('stopYears with open-ended chapters', () => {
  // As in content: the first chapter starts at 0 and the last ends past 632, for lib/content/gaps.ts.
  const open = [
    { start: 0, end: 610.6, surahs: [96, 68, 73] },
    { start: 610.6, end: 630, surahs: [74, 1] },
    { start: 630, end: 640, surahs: [9, 110] },
  ];

  it('keeps every stop on the strip and rising', () => {
    const [v0, v1] = stripRange('rev');
    const years = stopYears(open);
    const order = open.flatMap((c) => c.surahs).map((n) => years.get(n) ?? Number.NaN);
    for (const y of order) {
      expect(y).toBeGreaterThanOrEqual(v0);
      expect(y).toBeLessThanOrEqual(v1);
    }
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1] ?? 0);
  });
});
