export const QF_GOAL_RANGE = '1:1-114:6';
export const GOAL_MONTHS_MIN = 1;
export const GOAL_MONTHS_MAX = 24;

export type SharedGoal = { kind: 'surah' } | { kind: 'juz' } | { kind: 'months'; months: number };

const SURAH_DAYS = 114;
const JUZ_DAYS = 210;
const DAYS_PER_MONTH = 30;

/** The days QF spreads the whole Quran over for this goal. */
export function qfGoalDays(goal: SharedGoal): number {
  if (goal.kind === 'surah') return SURAH_DAYS;
  if (goal.kind === 'juz') return JUZ_DAYS;
  return goal.months * DAYS_PER_MONTH;
}
