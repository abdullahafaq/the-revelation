import { describe, expect, it } from 'vitest';
import {
  ayahsRead,
  balance,
  chapterProgress,
  isRollingWeek,
  nextUnread,
  percent,
  roadStops,
  roadWindow,
  splitMinutes,
  weekBars,
} from './overview.ts';

const order = Array.from({ length: 114 }, (_, i) => i + 1);

describe('nextUnread', () => {
  it('is the first surah of the order not read', () => {
    expect(nextUnread({}, order)).toBe(1);
    expect(nextUnread({ 1: 'x', 2: 'x' }, order)).toBe(3);
    expect(nextUnread({ 1: 'x' }, [5, 1, 9])).toBe(5);
  });

  it('is null once all are read', () => {
    expect(nextUnread(Object.fromEntries(order.map((n) => [n, 'x'])), order)).toBeNull();
  });
});

describe('roadWindow', () => {
  it.each([
    [5, 0, [0, 1, 2, 3, 4]],
    [5, 50, [48, 49, 50, 51, 52]],
    [5, 113, [109, 110, 111, 112, 113]],
    [8, 0, [0, 1, 2, 3, 4, 5, 6, 7]],
    [8, 50, [47, 48, 49, 50, 51, 52, 53, 54]],
    [8, 113, [106, 107, 108, 109, 110, 111, 112, 113]],
  ] as const)('size %i at index %i', (size, index, expected) => {
    expect(roadWindow(order, order[index] ?? 0, size)).toEqual(expected.map((i) => order[i]));
  });

  it('ends on the last stop when everything is read', () => {
    expect(roadWindow(order, null, 5).at(-1)).toBe(114);
  });
});

describe('roadStops', () => {
  it('marks read, current and unread stops', () => {
    expect(roadStops([1, 2, 3], { 1: 'x' }, 2)).toEqual([
      { surah: 1, read: true, current: false },
      { surah: 2, read: false, current: true },
      { surah: 3, read: false, current: false },
    ]);
  });
});

describe('ayahsRead', () => {
  it('sums the ayahs of read surahs', () => {
    const counts = [7, 286, 200];
    expect(ayahsRead({}, counts)).toBe(0);
    expect(ayahsRead({ 1: 'x', 3: 'x' }, counts)).toBe(207);
  });
});

describe('splitMinutes', () => {
  it('splits into hours and the minutes left', () => {
    expect(splitMinutes(45)).toEqual({ hours: 0, minutes: 45 });
    expect(splitMinutes(72)).toEqual({ hours: 1, minutes: 12 });
    expect(splitMinutes(120)).toEqual({ hours: 2, minutes: 0 });
  });
});

describe('percent', () => {
  it('is a share capped at 100, 0 for an empty total', () => {
    expect(percent(1, 4)).toBe(25);
    expect(percent(9, 4)).toBe(100);
    expect(percent(1, 0)).toBe(0);
  });
});

describe('chapterProgress', () => {
  const chapters = [
    { title: 'One', surahs: [96, 74] },
    { title: 'Two', surahs: [1, 111] },
  ];

  it('counts the read surahs of each chapter and marks the one holding the next stop', () => {
    expect(chapterProgress(chapters, { 96: 'x', 74: 'x', 1: 'x' }, 111)).toEqual([
      { number: 1, title: 'One', read: 2, total: 2, current: false },
      { number: 2, title: 'Two', read: 1, total: 2, current: true },
    ]);
  });

  it('marks none current once the road is complete', () => {
    expect(chapterProgress(chapters, {}, null).every((c) => !c.current)).toBe(true);
  });
});

describe('balance', () => {
  it('counts Makkan and Madani read surahs and names the lean', () => {
    const madani = new Set([2, 3]);
    expect(balance({ 1: 'x', 4: 'x', 5: 'x' }, madani)).toEqual({ makkan: 3, madani: 0, lean: 'makkan' });
    expect(balance({ 2: 'x', 3: 'x', 1: 'x', 4: 'x' }, madani).lean).toBe('even');
    expect(balance({ 2: 'x', 3: 'x', 4: 'x', 1: 'x' }, new Set([2, 3, 4])).lean).toBe('madani');
    expect(balance({}, madani).lean).toBeNull();
  });
});

describe('isRollingWeek', () => {
  it('is true Monday to Wednesday only', () => {
    const days = [7, 8, 9, 10, 11, 12, 13].map((d) => isRollingWeek(new Date(2026, 11, d)));
    expect(days).toEqual([true, true, true, false, false, false, false]);
  });
});

describe('weekBars', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).toISOString();

  it('is the last 7 days ending today on a Tuesday', () => {
    // Tue 8 Dec 2026
    const bars = weekBars({}, new Date(2026, 11, 8, 10));
    expect(bars.map((b) => b.date)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ]);
    expect(bars.at(-1)).toMatchObject({ today: true, future: false });
    expect(bars.filter((b) => b.today)).toHaveLength(1);
  });

  it('is Monday to Sunday on a Friday, with later days in the future', () => {
    // Fri 11 Dec 2026
    const bars = weekBars({}, new Date(2026, 11, 11, 10));
    expect(bars[0]?.date).toBe('2026-12-07');
    expect(bars[6]?.date).toBe('2026-12-13');
    expect(bars.map((b) => b.future)).toEqual([false, false, false, false, false, true, true]);
    expect(bars[4]?.today).toBe(true);
  });

  it('is Monday to Sunday on a Sunday', () => {
    const bars = weekBars({}, new Date(2026, 11, 13, 10));
    expect(bars[0]?.date).toBe('2026-12-07');
    expect(bars[6]).toMatchObject({ date: '2026-12-13', today: true, future: false });
  });

  it("counts surahs by the reader's local day, late evening included, and empty days are 0", () => {
    const read = {
      1: at(2026, 11, 8, 23, 30),
      2: at(2026, 11, 8, 0, 5),
      3: at(2026, 11, 9, 9),
      4: at(2026, 10, 1),
    };
    const bars = weekBars(read, new Date(2026, 11, 11, 10));
    expect(bars.map((b) => b.count)).toEqual([0, 2, 1, 0, 0, 0, 0]);
  });

  it('ignores a time that is not a date', () => {
    expect(weekBars({ 1: 'nope' }, new Date(2026, 11, 11)).every((b) => b.count === 0)).toBe(true);
  });

  it('crosses a month end', () => {
    // Wed 2 Dec: rolling 7 days start Thu 26 Nov
    const bars = weekBars({}, new Date(2026, 11, 2));
    expect(bars[0]?.date).toBe('2026-11-26');
  });
});
