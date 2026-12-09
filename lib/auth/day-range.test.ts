import { describe, expect, it } from 'vitest';
import { parseDayRange } from './day-range.ts';

describe('parseDayRange', () => {
  it('accepts real dates in order', () => {
    expect(parseDayRange('2026-12-01', '2026-12-10')).toEqual({ from: '2026-12-01', to: '2026-12-10' });
    expect(parseDayRange('2026-12-10', '2026-12-10')).toEqual({ from: '2026-12-10', to: '2026-12-10' });
  });

  it('accepts up to 366 days, counting both ends', () => {
    expect(parseDayRange('2024-01-01', '2024-12-31')).not.toBeNull();
    expect(parseDayRange('2024-01-01', '2025-01-01')).toBeNull();
  });

  it('refuses a range that runs backwards', () => {
    expect(parseDayRange('2026-12-10', '2026-12-09')).toBeNull();
  });

  it('refuses missing values, other shapes and dates that do not exist', () => {
    for (const [from, to] of [
      [null, '2026-12-10'],
      ['2026-12-01', null],
      ['2026-12-1', '2026-12-10'],
      ['2026/12/01', '2026-12-10'],
      ['2026-12-01T00:00', '2026-12-10'],
      ['2026-02-30', '2026-03-01'],
      ['2026-13-01', '2026-13-02'],
      ['2026-00-10', '2026-01-10'],
    ] as const) {
      expect(parseDayRange(from, to)).toBeNull();
    }
  });
});
