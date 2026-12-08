import { describe, expect, it } from 'vitest';
import { lineStarts } from './lines.ts';

describe('lineStarts', () => {
  it('marks the first item and every item that wraps to a new line', () => {
    expect(lineStarts([0, 0, 0, 30, 30, 60])).toEqual([true, false, false, true, false, true]);
  });

  it('ignores sub-pixel differences on the same line', () => {
    expect(lineStarts([10, 10.5, 9.6])).toEqual([true, false, false]);
  });

  it('handles an empty list', () => {
    expect(lineStarts([])).toEqual([]);
  });
});
