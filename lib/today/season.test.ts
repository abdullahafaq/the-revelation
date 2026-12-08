import { afterEach, describe, expect, it, vi } from 'vitest';
import { todaySeason } from './season.ts';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const DAYS = 62;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('todaySeason', () => {
  it('counts down to Ramadan within the window', () => {
    expect(todaySeason(at(2026, 12, 8, 20), DAYS)).toMatchObject({ kind: 'countdown', days: 62, year: 1448 });
    expect(todaySeason(at(2026, 12, 7), DAYS)).toEqual({ kind: 'none' });
  });

  it('puts Friday before the countdown', () => {
    expect(todaySeason(at(2026, 12, 11, 9), DAYS)).toEqual({ kind: 'friday' });
  });

  it('puts Ramadan before Friday, from its first night to its last', () => {
    expect(todaySeason(at(2027, 2, 8), DAYS)).toEqual({
      kind: 'ramadan',
      night: 1,
      year: 1448,
      preview: false,
    });
    expect(todaySeason(at(2027, 2, 12), DAYS)).toMatchObject({ kind: 'ramadan', night: 5 });
    let last = at(2027, 2, 8);
    while (
      todaySeason(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1, 12), DAYS).kind ===
      'ramadan'
    ) {
      last = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1, 12);
    }
    expect((todaySeason(last, DAYS) as { night: number }).night).toBeGreaterThanOrEqual(29);
  });

  it('follows the local day at midnight', () => {
    expect(todaySeason(new Date(2027, 1, 7, 23, 59), DAYS)).toMatchObject({ kind: 'countdown', days: 1 });
    expect(todaySeason(new Date(2027, 1, 8, 0, 0), DAYS)).toMatchObject({ kind: 'ramadan', night: 1 });
  });

  it('previews each kind', () => {
    expect(todaySeason(at(2026, 12, 9), DAYS, 'ramadan')).toMatchObject({
      kind: 'ramadan',
      year: 1448,
      preview: true,
    });
    expect(todaySeason(at(2026, 12, 9), DAYS, 'friday')).toEqual({ kind: 'friday' });
    expect(todaySeason(at(2026, 6, 1), DAYS, 'countdown')).toMatchObject({ kind: 'countdown', year: 1448 });
    expect(todaySeason(at(2026, 12, 11), DAYS, 'normal')).toEqual({ kind: 'none' });
  });

  it('never guesses Ramadan when the runtime lacks the Umm al-Qura calendar', () => {
    const Real = Intl.DateTimeFormat;
    // A runtime without Umm al-Qura falls back to Gregorian whatever calendar is asked for.
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      ((_locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) =>
        new Real('en-u-ca-gregory', options)) as unknown as typeof Intl.DateTimeFormat,
    );
    expect(todaySeason(at(2027, 2, 8), DAYS)).toEqual({ kind: 'none' });
    expect(todaySeason(at(2026, 12, 11), DAYS)).toEqual({ kind: 'friday' });
    expect(todaySeason(at(2026, 12, 9), DAYS, 'ramadan')).toEqual({ kind: 'none' });
  });
});
