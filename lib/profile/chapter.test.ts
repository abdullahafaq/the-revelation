import { describe, expect, it } from 'vitest';
import { currentChapter, startYear } from './chapter.ts';

const chapters = [
  { title: 'One', surahs: [96, 74] },
  { title: 'Two', surahs: [1, 111] },
];

describe('currentChapter', () => {
  it('is the chapter of the first surah not yet read, in revelation order', () => {
    expect(currentChapter(chapters, {})).toBe('One');
    expect(currentChapter(chapters, { 96: 'x' })).toBe('One');
    expect(currentChapter(chapters, { 96: 'x', 74: 'x' })).toBe('Two');
    expect(currentChapter(chapters, { 96: 'x', 1: 'x' })).toBe('One');
  });

  it('is null once every surah is read', () => {
    expect(currentChapter(chapters, { 96: 'x', 74: 'x', 1: 'x', 111: 'x' })).toBeNull();
  });
});

describe('startYear', () => {
  it('is the first year of a span, and the year itself when there is one', () => {
    expect(startYear('610–613')).toBe('610');
    expect(startYear('622')).toBe('622');
  });
});
