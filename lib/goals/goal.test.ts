import { describe, expect, it } from 'vitest';
import type { Goal } from '../progress/types.ts';
import { goalProgress } from './goal.ts';

const now = new Date(2026, 11, 8, 10); // Tuesday
const at = (d: Date) => d.toISOString();

describe('goalProgress', () => {
  it('surah: full when a surah was read today', () => {
    const goal: Goal = { kind: 'surah', createdAt: at(new Date(2026, 11, 1)) };
    const today = goalProgress(goal, { 1: at(new Date(2026, 11, 8, 6)) }, now);
    expect(today).toMatchObject({ kind: 'surah', ratio: 1, doneToday: true });
    const yesterday = goalProgress(goal, { 1: at(new Date(2026, 11, 7, 23)) }, now);
    expect(yesterday).toMatchObject({ ratio: 0, doneToday: false });
  });

  it('months: counts months left from createdAt, not from the first read', () => {
    const goal: Goal = { kind: 'months', months: 6, createdAt: at(new Date(2026, 9, 8)) };
    const result = goalProgress(goal, { 1: at(new Date(2026, 11, 7)) }, now);
    expect(result.monthsLeft).toBe(4);
    expect(result.read).toBe(1);
    expect(result.ratio).toBeCloseTo(1 / 114);
  });

  it('months: is on track when reading keeps pace, behind when not', () => {
    const goal: Goal = { kind: 'months', months: 6, createdAt: at(new Date(2026, 9, 8)) };
    const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, at(now)]));
    expect(goalProgress(goal, many, now).onTrack).toBe(true);
    expect(goalProgress(goal, {}, now).onTrack).toBe(false);
  });

  it('months: never reports negative months left', () => {
    const goal: Goal = { kind: 'months', months: 1, createdAt: at(new Date(2026, 0, 1)) };
    expect(goalProgress(goal, {}, now).monthsLeft).toBe(0);
  });

  it('juz: the share of this week (from Monday) with a surah read', () => {
    const goal: Goal = { kind: 'juz', createdAt: at(new Date(2026, 11, 1)) };
    const read = {
      1: at(new Date(2026, 11, 7, 9)),
      2: at(new Date(2026, 11, 7, 20)),
      3: at(new Date(2026, 11, 8, 8)),
      4: at(new Date(2026, 11, 6, 8)), // Sunday of the previous week
    };
    const result = goalProgress(goal, read, now);
    expect(result.daysThisWeek).toBe(2);
    expect(result.ratio).toBeCloseTo(2 / 7);
  });

  it('juz: counts a Sunday against the week that began the Monday before', () => {
    const goal: Goal = { kind: 'juz', createdAt: at(new Date(2026, 11, 1)) };
    const sunday = new Date(2026, 11, 13, 10);
    const result = goalProgress(goal, { 1: at(new Date(2026, 11, 7, 9)) }, sunday);
    expect(result.daysThisWeek).toBe(1);
  });

  it('own: no ratio', () => {
    const goal: Goal = { kind: 'own', createdAt: at(now) };
    expect(goalProgress(goal, { 1: at(now) }, now)).toMatchObject({ kind: 'own', ratio: 0 });
  });
});
