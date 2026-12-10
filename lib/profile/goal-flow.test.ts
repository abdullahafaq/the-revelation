import { describe, expect, it } from 'vitest';
import type { Goal } from '@/lib/progress/types';
import { type GoalRowState, goalConfirm, showsQuranIdGoal, stepMonths } from './goal-flow.ts';

const at = '2026-12-10T10:00:00.000Z';
const juz: Goal = { kind: 'juz', createdAt: at };

function row(patch: Partial<GoalRowState>): GoalRowState {
  return { device: null, accountHasGoal: false, signedIn: true, ...patch };
}

describe('goalConfirm', () => {
  it('never asks a signed-out reader, whatever is picked', () => {
    for (const picked of ['surah', 'juz', 'months', 'own'] as const) {
      expect(goalConfirm(row({ signedIn: false, accountHasGoal: true }), picked)).toBeNull();
      expect(goalConfirm(row({ signedIn: false, accountHasGoal: null }), picked)).toBeNull();
    }
  });

  it('asks before own pace removes a goal Quran ID holds', () => {
    expect(goalConfirm(row({ accountHasGoal: true }), 'own')).toBe('remove');
    expect(goalConfirm(row({ accountHasGoal: true, device: juz }), 'own')).toBe('remove');
  });

  it('lets own pace through when Quran ID holds no goal', () => {
    expect(goalConfirm(row({ accountHasGoal: false }), 'own')).toBeNull();
  });

  it('asks before replacing a goal from Quran ID this device never chose', () => {
    expect(goalConfirm(row({ accountHasGoal: true }), 'surah')).toBe('replace');
    expect(goalConfirm(row({ accountHasGoal: true }), 'months')).toBe('replace');
  });

  it('replaces silently once this device holds its own choice', () => {
    expect(goalConfirm(row({ accountHasGoal: true, device: juz }), 'surah')).toBeNull();
  });

  it('asks nothing while Quran ID has not answered', () => {
    for (const picked of ['surah', 'own'] as const) {
      expect(goalConfirm(row({ accountHasGoal: null }), picked)).toBeNull();
    }
  });
});

describe('showsQuranIdGoal', () => {
  it('shows the goal from Quran ID only when signed in, with no choice here and one there', () => {
    expect(showsQuranIdGoal(row({ accountHasGoal: true }))).toBe(true);
    expect(showsQuranIdGoal(row({ accountHasGoal: true, device: juz }))).toBe(false);
    expect(showsQuranIdGoal(row({ accountHasGoal: false }))).toBe(false);
    expect(showsQuranIdGoal(row({ accountHasGoal: true, signedIn: false }))).toBe(false);
  });

  it('is false while Quran ID is still answering', () => {
    expect(showsQuranIdGoal(row({ accountHasGoal: null }))).toBe(false);
  });
});

describe('stepMonths', () => {
  it('moves by one within 1 to 24 months', () => {
    expect(stepMonths(6, 1)).toBe(7);
    expect(stepMonths(6, -1)).toBe(5);
    expect(stepMonths(24, 1)).toBe(24);
    expect(stepMonths(1, -1)).toBe(1);
  });
});
