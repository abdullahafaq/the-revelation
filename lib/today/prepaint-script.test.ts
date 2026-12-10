import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { getToday } from '../content/today.ts';
import { todayClock } from './period.ts';
import { TODAY_PREPAINT_SCRIPT } from './prepaint-script.ts';
import { parsePreview } from './preview.ts';

function run(path: string, search: string, date: Date) {
  const attributes = new Map<string, string>();
  const RealDate = Date;
  runInNewContext(TODAY_PREPAINT_SCRIPT, {
    location: { pathname: path, search },
    URLSearchParams,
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
});
