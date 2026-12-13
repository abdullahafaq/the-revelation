import { describe, expect, it } from 'vitest';
import { fitScale, wrapLines } from './share-card.ts';

describe('wrapLines', () => {
  it('wraps words onto multiple lines without exceeding maxWidth', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines('one two three four five', 100, measure)).toEqual(['one two', 'three four', 'five']);
    expect(wrapLines('   ', 100, measure)).toEqual([]);
  });
});

describe('fitScale', () => {
  it('keeps full size when the words fit and shrinks them when they do not', () => {
    expect(fitScale(() => 100, 200)).toBe(1);
    const scale = fitScale((s) => 1000 * s, 500);
    expect(scale).toBeLessThanOrEqual(0.5);
    expect(scale).toBeGreaterThan(0.4);
  });
});
