/**
 * The need the chips mark as current: the last section whose top has reached `line`, or the first
 * when none has yet. `tops` are the sections' distances from the top of the viewport, in order.
 */
export function activeNeed(tops: readonly number[], line: number): number {
  let active = 0;
  tops.forEach((top, i) => {
    if (top <= line) active = i;
  });
  return active;
}
