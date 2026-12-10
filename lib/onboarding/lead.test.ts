import { describe, expect, it } from 'vitest';
import { welcomeLead } from './lead.ts';

// Local noon, so the Umm al-Qura day can't shift with the test machine's time zone.
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('welcomeLead', () => {
  it('greets Ramadan during Ramadan and not outside it', () => {
    expect(welcomeLead(at(2026, 3, 1), '')).toBe('ramadan');
    expect(welcomeLead(at(2026, 12, 11), '')).toBe('normal');
  });

  it('follows ?preview=ramadan and ?preview=normal', () => {
    expect(welcomeLead(at(2026, 12, 11), '?preview=ramadan')).toBe('ramadan');
    expect(welcomeLead(at(2026, 3, 1), '?preview=normal')).toBe('normal');
    expect(welcomeLead(at(2026, 12, 11), '?preview=nonsense')).toBe('normal');
  });
});
