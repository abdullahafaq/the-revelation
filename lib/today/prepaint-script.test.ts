import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { getToday } from '../content/today.ts';
import { PROGRESS_KEYS } from '../progress/keys.ts';
import { PRACTICE_LOG_KEY } from '../recite/practice-log.ts';
import { todayClock } from './period.ts';
import { TODAY_PREPAINT_SCRIPT } from './prepaint-script.ts';
import { parsePreview } from './preview.ts';

function run(path: string, search: string, date: Date, stored: Record<string, string> = {}) {
  const attributes = new Map<string, string>();
  const RealDate = Date;
  runInNewContext(TODAY_PREPAINT_SCRIPT, {
    location: { pathname: path, search },
    URLSearchParams,
    localStorage: { getItem: (key: string) => stored[key] ?? null },
    Date: class extends RealDate {
      constructor() {
        super(date.getTime());
      }
    },
    document: { documentElement: { setAttribute: (k: string, v: string) => attributes.set(k, v) } },
  });
  return attributes;
}

describe('TODAY_PREPAINT_SCRIPT', () => {
  it('agrees with todayClock at every minute of the day', () => {
    for (let m = 0; m < 24 * 60; m++) {
      const date = new Date(2026, 11, 8, Math.floor(m / 60), m % 60);
      const clock = todayClock(date, getToday());
      const set = run('/today', '', date);
      expect([set.get('data-today-period'), set.get('data-today-greeting')]).toEqual([
        clock.period,
        String(clock.greeting),
      ]);
    }
    // 1,440 fresh VM contexts: well under a second alone, but past Vitest's 5 s default on a busy machine.
  }, 30_000);

  it('reads a previewed period the way parsePreview does', () => {
    const date = new Date(2026, 11, 8, 14, 0);
    for (const search of [
      '?preview=predawn',
      '?preview=ramadan,evening',
      '?preview=night',
      '?preview=bogus',
    ]) {
      const clock = todayClock(date, getToday(), parsePreview(search).period);
      const set = run('/today', search, date);
      expect(set.get('data-today-period'), search).toBe(clock.period);
      expect(set.get('data-today-greeting'), search).toBe(String(clock.greeting));
    }
  });

  it('leaves every other page alone', () => {
    expect(run('/quran', '', new Date()).size).toBe(0);
    expect(run('/today/x', '', new Date()).size).toBe(0);
    expect(run('/today/', '', new Date()).size).toBe(2);
  });

  it("holds the Revise card's space only when the card will show", () => {
    const now = new Date(2026, 11, 8, 9);
    const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
    const log = (...slips: { key: string; at: string }[]) => ({
      [PRACTICE_LOG_KEY]: JSON.stringify({
        112: { runs: 1, lastRunAt: daysAgo(0), lastCleanAt: null, slips },
      }),
    });
    const held = (stored: Record<string, string>) => run('/today', '', now, stored).has('data-today-revise');
    const twice = log({ key: '112:3', at: daysAgo(1) }, { key: '112:3', at: daysAgo(2) });
    expect(held(twice)).toBe(true);
    expect(held({ ...twice, [PROGRESS_KEYS.reviseHidden]: '2026-12-08' })).toBe(false);
    expect(held({ ...twice, [PROGRESS_KEYS.reviseHidden]: '2026-12-07' })).toBe(true);
    expect(held(log({ key: '112:3', at: daysAgo(1) }, { key: '112:2', at: daysAgo(1) }))).toBe(false);
    expect(held(log({ key: '112:3', at: daysAgo(1) }, { key: '112:3', at: daysAgo(40) }))).toBe(false);
    expect(held({ [PRACTICE_LOG_KEY]: '{not json' })).toBe(false);
    expect(held({})).toBe(false);
  });
});
