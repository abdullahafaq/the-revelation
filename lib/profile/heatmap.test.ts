import { describe, expect, it } from 'vitest';
import {
  clampTipX,
  type DayActivity,
  dayDetail,
  deviceDayLog,
  earliestYear,
  heatLevel,
  mergeQfDays,
  moveFocus,
  yearGrid,
  yearTotals,
} from './heatmap.ts';

const ayahCounts = Array.from({ length: 114 }, (_, i) => i + 1);
const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
const day = (ayahs: number | null, surahs: number[] = []): DayActivity => ({ ayahs, minutes: null, surahs });

describe('deviceDayLog', () => {
  it('buckets read surahs by the local day, summing their ayahs in the order read', () => {
    const log = deviceDayLog(
      { 5: local(2026, 3, 2, 23), 2: local(2026, 3, 2, 1), 9: local(2026, 3, 3, 0) },
      ayahCounts,
    );
    expect(log.get('2026-03-02')).toEqual({ ayahs: 7, minutes: null, surahs: [2, 5] });
    expect(log.get('2026-03-03')).toEqual({ ayahs: 9, minutes: null, surahs: [9] });
    expect(log.size).toBe(2);
  });

  it('skips times it cannot read', () => {
    expect(deviceDayLog({ 1: 'not a date' }, ayahCounts).size).toBe(0);
  });
});

describe('mergeQfDays', () => {
  const device = new Map([
    ['2026-03-02', day(7, [2, 5])],
    ['2026-03-04', day(3, [3])],
  ]);

  it("takes Quran ID's counts for its days, keeping the device's surahs and days", () => {
    const log = mergeQfDays(device, [
      { date: '2026-03-02', versesRead: 40, secondsRead: 600 },
      { date: '2026-03-05', versesRead: undefined, secondsRead: 20 },
    ]);
    expect(log.get('2026-03-02')).toEqual({ ayahs: 40, minutes: 10, surahs: [2, 5] });
    expect(log.get('2026-03-04')).toEqual(day(3, [3]));
    expect(log.get('2026-03-05')).toEqual({ ayahs: null, minutes: 1, surahs: [] });
  });

  it('ignores a day with nothing read', () => {
    expect(mergeQfDays(new Map(), [{ date: '2026-03-02', versesRead: 0, secondsRead: 0 }]).size).toBe(0);
  });
});

describe('heatLevel', () => {
  it.each([
    [undefined, 0],
    [day(null), 1],
    [day(1), 1],
    [day(10), 1],
    [day(11), 2],
    [day(30), 2],
    [day(31), 3],
    [day(80), 3],
    [day(81), 4],
  ] as const)('%o is level %i', (input, level) => {
    expect(heatLevel(input)).toBe(level);
  });
});

describe('yearGrid', () => {
  it('runs from the Monday on or before 1 January to the week of 31 December', () => {
    // 1 Jan 2026 is a Thursday, 31 Dec 2026 a Thursday.
    const grid = yearGrid(2026, new Date(2026, 5, 15));
    expect(grid.rows).toHaveLength(7);
    expect(grid.weeks).toBe(53);
    expect(grid.rows[0]?.[0]).toMatchObject({ date: '2025-12-29', inYear: false });
    expect(grid.rows[3]?.[0]).toMatchObject({ date: '2026-01-01', inYear: true });
    expect(grid.rows[3]?.[52]).toMatchObject({ date: '2026-12-31', inYear: true });
    expect(grid.rows[4]?.[52]).toMatchObject({ date: '2027-01-01', inYear: false });
    const inYear = grid.rows.flat().filter((cell) => cell.inYear);
    expect(inYear).toHaveLength(365);
  });

  it('marks today and the days after it', () => {
    const grid = yearGrid(2026, new Date(2026, 0, 2, 9));
    const cells = grid.rows.flat();
    expect(cells.filter((cell) => cell.today).map((cell) => cell.date)).toEqual(['2026-01-02']);
    expect(cells.find((cell) => cell.date === '2026-01-03')?.future).toBe(true);
    expect(cells.find((cell) => cell.date === '2026-01-01')?.future).toBe(false);
  });

  it('starts each month in the column of its first day', () => {
    const grid = yearGrid(2026, new Date(2026, 5, 15));
    expect(grid.months[0]).toEqual({ month: 0, column: 0 });
    // 1 Feb 2026 is a Sunday: the last row of the week starting Monday 26 Jan, column 4.
    expect(grid.months[1]).toEqual({ month: 1, column: 4 });
  });

  it('gives a leap year 366 days', () => {
    expect(
      yearGrid(2028, new Date(2026, 0, 1))
        .rows.flat()
        .filter((c) => c.inYear),
    ).toHaveLength(366);
  });
});

describe('yearTotals', () => {
  it('counts the days and known ayahs of one year', () => {
    const log = new Map([
      ['2025-12-31', day(50)],
      ['2026-01-01', day(12)],
      ['2026-05-05', day(null)],
    ]);
    expect(yearTotals(log, 2026)).toEqual({ days: 2, ayahs: 12 });
  });
});

describe('earliestYear', () => {
  const now = new Date(2026, 5, 1);
  const device = new Map([['2024-02-01', day(3)]]);

  it('is the earliest year this device read in, or this year', () => {
    expect(earliestYear(now, new Map(), new Map(), false)).toBe(2026);
    expect(earliestYear(now, device, new Map(), false)).toBe(2024);
  });

  it('signed in, offers one year before the oldest year Quran ID had reading in', () => {
    expect(earliestYear(now, new Map(), new Map([[2026, true]]), true)).toBe(2025);
    expect(
      earliestYear(
        now,
        new Map(),
        new Map([
          [2026, true],
          [2025, false],
        ]),
        true,
      ),
    ).toBe(2026);
    expect(earliestYear(now, device, new Map([[2026, false]]), true)).toBe(2024);
  });
});

describe('moveFocus', () => {
  const grid = yearGrid(2026, new Date(2026, 0, 14));
  // 1 Jan 2026 sits at row 3 (Thursday), column 0; 14 Jan (today) is a Wednesday, row 2, column 2.

  it('moves a day with up and down and a week with left and right', () => {
    expect(moveFocus(grid, { row: 3, column: 1 }, 'ArrowDown')).toEqual({ row: 4, column: 1 });
    expect(moveFocus(grid, { row: 6, column: 0 }, 'ArrowDown')).toEqual({ row: 0, column: 1 });
    expect(moveFocus(grid, { row: 0, column: 1 }, 'ArrowUp')).toEqual({ row: 6, column: 0 });
    expect(moveFocus(grid, { row: 3, column: 0 }, 'ArrowRight')).toEqual({ row: 3, column: 1 });
    expect(moveFocus(grid, { row: 2, column: 2 }, 'ArrowLeft')).toEqual({ row: 2, column: 1 });
  });

  it('stops at the edges of the year and at today', () => {
    expect(moveFocus(grid, { row: 3, column: 0 }, 'ArrowUp')).toBeNull();
    expect(moveFocus(grid, { row: 3, column: 0 }, 'ArrowLeft')).toBeNull();
    expect(moveFocus(grid, { row: 2, column: 2 }, 'ArrowDown')).toBeNull();
    expect(moveFocus(grid, { row: 2, column: 2 }, 'ArrowRight')).toBeNull();
  });

  it('jumps to the first and last open day with Home and End', () => {
    expect(moveFocus(grid, { row: 2, column: 2 }, 'Home')).toEqual({ row: 3, column: 0 });
    expect(moveFocus(grid, { row: 3, column: 0 }, 'End')).toEqual({ row: 2, column: 2 });
  });

  it('ignores other keys', () => {
    expect(moveFocus(grid, { row: 3, column: 0 }, 'Tab')).toBeNull();
  });
});

describe('dayDetail', () => {
  it('says what the source knows', () => {
    expect(dayDetail(undefined)).toBe('none');
    expect(dayDetail({ ayahs: 4, minutes: 2, surahs: [] })).toBe('read');
    expect(dayDetail(day(4))).toBe('ayahs');
    expect(dayDetail({ ayahs: null, minutes: 2, surahs: [] })).toBe('minutes');
    expect(dayDetail(day(null))).toBe('youRead');
  });
});

describe('clampTipX', () => {
  it('leaves a centred tip alone when it already fits', () => {
    expect(clampTipX(200, 120, 0, 500)).toBe(200);
  });

  it('clamps near the left and right edges of the visible scroller, accounting for scrollLeft', () => {
    expect(clampTipX(20, 120, 0, 500)).toBe(64);
    expect(clampTipX(480, 120, 0, 500)).toBe(436);
    expect(clampTipX(110, 120, 100, 350)).toBe(164);
    expect(clampTipX(440, 120, 100, 350)).toBe(386);
  });

  it('centres a tip wider than the scroller', () => {
    expect(clampTipX(20, 400, 50, 300)).toBe(200);
  });
});
