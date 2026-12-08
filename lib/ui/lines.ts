/**
 * Which items in a wrapped row start a new line, from each item's top offset. Separator dots go
 * only between items on the same line, never at the start of one.
 */
export function lineStarts(tops: readonly number[]): boolean[] {
  return tops.map((top, i) => i === 0 || Math.abs(top - (tops[i - 1] ?? top)) > 1);
}
