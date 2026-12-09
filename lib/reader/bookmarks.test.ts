import { describe, expect, it } from 'vitest';
import { mergeLoaded, withBookmark } from './bookmarks.ts';

describe('withBookmark', () => {
  it('sets one key on or off and leaves the others', () => {
    const start = new Set(['1:1', '2:2']);
    expect([...withBookmark(start, '3:3', true)].sort()).toEqual(['1:1', '2:2', '3:3']);
    expect([...withBookmark(start, '1:1', false)]).toEqual(['2:2']);
    expect(start.size).toBe(2);
  });

  it('hands back the same set when nothing changes', () => {
    const start = new Set(['1:1']);
    expect(withBookmark(start, '1:1', true)).toBe(start);
    expect(withBookmark(start, '9:9', false)).toBe(start);
  });
});

describe('mergeLoaded', () => {
  it('is the loaded list when nothing was toggled meanwhile', () => {
    expect([...mergeLoaded(['1:1', '68:4'], new Map())].sort()).toEqual(['1:1', '68:4']);
  });

  it('keeps toggles made while the load was in flight', () => {
    const touched = new Map([
      ['68:4', true],
      ['1:1', false],
    ]);
    expect([...mergeLoaded(['1:1', '2:2'], touched)].sort()).toEqual(['2:2', '68:4']);
  });
});
