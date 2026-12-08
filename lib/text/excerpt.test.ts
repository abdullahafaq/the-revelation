import { describe, expect, it } from 'vitest';
import { excerpt } from './excerpt.ts';

describe('excerpt', () => {
  it('returns nothing for empty input', () => {
    expect(excerpt([], 100)).toEqual({ paragraphs: [], truncated: false });
  });

  it('keeps everything that fits exactly', () => {
    expect(excerpt(['abcde', 'fghij'], 10)).toEqual({ paragraphs: ['abcde', 'fghij'], truncated: false });
  });

  it('keeps whole paragraphs and cuts the crossing one at a word boundary', () => {
    const out = excerpt(['one two', 'three four five'], 15);
    expect(out.truncated).toBe(true);
    expect(out.paragraphs[0]).toBe('one two');
    expect(out.paragraphs[1]).toBe('three…');
    expect(out.paragraphs.join('').length).toBeLessThanOrEqual(15);
  });

  it('cuts one giant word mid-word', () => {
    const out = excerpt(['x'.repeat(50)], 10);
    expect(out).toEqual({ paragraphs: [`${'x'.repeat(9)}…`], truncated: true });
  });

  it('never splits a surrogate pair', () => {
    for (let max = 2; max < 8; max++) {
      const out = excerpt(['😀😀😀😀😀😀😀😀'], max);
      expect(out.paragraphs.join('')).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
    }
  });

  it('puts the ellipsis on the previous paragraph when no room is left', () => {
    expect(excerpt(['abcd', 'efgh'], 4)).toEqual({ paragraphs: ['abcd…'], truncated: true });
  });

  it('stops at the paragraph cap and marks the last kept one', () => {
    expect(excerpt(['a', 'b', 'c', 'd'], 100, 2)).toEqual({ paragraphs: ['a', 'b…'], truncated: true });
    expect(excerpt(['a', 'b'], 100, 2)).toEqual({ paragraphs: ['a', 'b'], truncated: false });
  });
});
