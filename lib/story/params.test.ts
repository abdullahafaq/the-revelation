import { describe, expect, it } from 'vitest';
import { parseStoryParams, storyParams } from './params.ts';
import { storyPartHref } from './routes.ts';

const counts = [5, 7, 6, 4, 8, 9];

describe('parseStoryParams', () => {
  it('starts at part 1 when nothing is given', () => {
    expect(parseStoryParams('', counts)).toEqual({ part: 1, idx: 0 });
  });

  it('reads part and step, with or without the question mark', () => {
    expect(parseStoryParams('?part=3&step=2', counts)).toEqual({ part: 3, idx: 2 });
    expect(parseStoryParams('part=3&step=2', counts)).toEqual({ part: 3, idx: 2 });
  });

  it('clamps out-of-range values', () => {
    expect(parseStoryParams('?part=9&step=99', counts)).toEqual({ part: 6, idx: 8 });
    expect(parseStoryParams('?step=-1', counts)).toEqual({ part: 1, idx: 0 });
    expect(parseStoryParams('?part=0', counts)).toEqual({ part: 1, idx: 0 });
  });

  it('falls back to the default for non-integers', () => {
    expect(parseStoryParams('?part=abc', counts)).toEqual({ part: 1, idx: 0 });
    expect(parseStoryParams('?part=2&step=1.5', counts)).toEqual({ part: 2, idx: 0 });
    expect(parseStoryParams('?part=&step=', counts)).toEqual({ part: 1, idx: 0 });
  });
});

describe('storyParams', () => {
  it('writes part and step', () => {
    expect(storyParams({ part: 3, idx: 2 })).toBe('?part=3&step=2');
  });

  it('is empty at the very start', () => {
    expect(storyParams({ part: 1, idx: 0 })).toBe('');
  });

  it('round-trips every position', () => {
    for (let p = 1; p <= counts.length; p++) {
      for (let idx = 0; idx < (counts[p - 1] ?? 0); idx++) {
        const pos = { part: p, idx };
        expect(parseStoryParams(storyParams(pos), counts)).toEqual(pos);
      }
    }
  });
});

describe('storyPartHref', () => {
  it('links to a part of the story', () => {
    expect(storyPartHref(4)).toBe('/story?part=4');
  });
});
