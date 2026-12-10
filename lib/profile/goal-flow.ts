import { GOAL_MONTHS_MAX, GOAL_MONTHS_MIN } from '@/lib/goals/qf-goal';
import type { Goal } from '@/lib/progress/types';

/** Where the months stepper starts the first time months is picked (Profile board). */
export const GOAL_MONTHS_DEFAULT = 6;

/** What the goal row knows: this device's choice, and whether Quran ID holds a goal (null until it answers). */
export type GoalRowState = { device: Goal | null; accountHasGoal: boolean | null; signedIn: boolean };

/**
 * The confirm a pick needs before it touches Quran ID: own pace removes the goal there, and any
 * other pick replaces a goal there that this device never chose. Never one before Quran ID answers.
 */
export function goalConfirm(state: GoalRowState, picked: Goal['kind']): 'replace' | 'remove' | null {
  if (!state.signedIn || state.accountHasGoal !== true) return null;
  if (picked === 'own') return 'remove';
  return state.device === null ? 'replace' : null;
}

/** Quran ID holds a goal (made on quran.com, say) and this device has no choice to show for it. */
export function showsQuranIdGoal(state: GoalRowState): boolean {
  return state.signedIn && state.device === null && state.accountHasGoal === true;
}

/** Within what Quran ID accepts. */
export function clampMonths(months: number): number {
  return Math.min(GOAL_MONTHS_MAX, Math.max(GOAL_MONTHS_MIN, Math.round(months)));
}

/** One month more or less, within what Quran ID accepts. */
export function stepMonths(months: number, by: 1 | -1): number {
  return clampMonths(months + by);
}
