import { describe, expect, it } from 'vitest';
import { qfGoalDays } from './qf-goal.ts';

describe('qfGoalDays', () => {
  it('gives a surah goal 114 days and a juz goal 210', () => {
    expect(qfGoalDays({ kind: 'surah' })).toBe(114);
    expect(qfGoalDays({ kind: 'juz' })).toBe(210);
  });

  it('counts a month as 30 days', () => {
    expect(qfGoalDays({ kind: 'months', months: 1 })).toBe(30);
    expect(qfGoalDays({ kind: 'months', months: 24 })).toBe(720);
  });
});
