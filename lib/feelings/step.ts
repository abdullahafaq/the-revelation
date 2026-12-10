/** A swipe must travel this far across to count (the board's 60 px)... */
const SWIPE_MIN = 60;
/** ...and be this much more across than down, so scrolling the page never turns a step. */
const SWIPE_RATIO = 1.5;

/** The step a move lands on, or null at either end. `delta` is 1 for next, -1 for previous. */
export function stepTo(index: number, delta: 1 | -1, count: number): number | null {
  const next = index + delta;
  return next < 0 || next >= count ? null : next;
}

/** Which way a finger's travel turns the step: left (negative dx) goes on, right goes back. */
export function swipeDelta(dx: number, dy: number): 1 | -1 | null {
  if (Math.abs(dx) <= SWIPE_MIN || Math.abs(dx) <= Math.abs(dy) * SWIPE_RATIO) return null;
  return dx < 0 ? 1 : -1;
}
