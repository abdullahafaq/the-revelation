import { describe, expect, it } from 'vitest';
import { chapterOfSurahs } from './chapter-of.ts';

describe('chapterOfSurahs', () => {
  it('follows each story, and a surah without one stays with the one before', () => {
    const map = chapterOfSurahs(
      [96, 68, 73, 74],
      [
        { number: 96, chapter: 1 },
        { number: 74, chapter: 2 },
      ],
      [{ id: 1 }, { id: 2 }],
    );
    expect([...map]).toEqual([
      [96, 1],
      [68, 1],
      [73, 1],
      [74, 2],
    ]);
  });

  it('starts a leading surah without a story in the first chapter', () => {
    expect(chapterOfSurahs([5], [], [{ id: 3 }]).get(5)).toBe(3);
  });
});
