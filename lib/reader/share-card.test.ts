import { describe, expect, it } from 'vitest';
import { wrapLines } from './share-card.ts';

describe('wrapLines', () => {
  it('wraps words onto multiple lines without exceeding maxWidth', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines('one two three four five', 100, measure)).toEqual(['one two', 'three four', 'five']);
    expect(wrapLines('   ', 100, measure)).toEqual([]);
  });
});
