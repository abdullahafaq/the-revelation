import { describe, expect, it } from 'vitest';
import { pickSomewhereNew } from './somewhere-new.ts';

describe('pickSomewhereNew', () => {
  const chapters = [{ surahs: [96, 68] }, { surahs: [73, 74, 1] }];

  it('favours unopened surahs in the current Journey chapter', () => {
    expect(pickSomewhereNew(chapters, new Set([96]), () => 0)).toBe(68);
    expect(pickSomewhereNew(chapters, new Set([96, 68]), () => 0.5)).toBe(74);
  });

  it('returns null once every surah has been opened', () => {
    expect(pickSomewhereNew(chapters, new Set([96, 68, 73, 74, 1]))).toBeNull();
  });
});
