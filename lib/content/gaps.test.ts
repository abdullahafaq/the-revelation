import { describe, expect, it } from 'vitest';
import { formatRanges, yearFitsChapter, yearsMentioned } from './gaps.ts';

describe('yearsMentioned', () => {
  it('finds years in the line, the moment and the paragraphs', () => {
    expect(
      yearsMentioned({
        number: 8,
        status: 'draft',
        line: 'Revealed after the Battle of Badr, 624.',
        chapter: 8,
        image: 'x',
        behind: [{ text: 'In 622 they left; 1440 is not a year we track.', source: 's' }],
        moment: {
          place: 'p',
          year: '~624',
          stage: 's',
          happening: 'h',
          known: true,
          highlight: '8:1',
          listen: ['l'],
          prompt: 'p',
        },
      }),
    ).toEqual([622, 624]);
  });
});

describe('yearFitsChapter', () => {
  const chapter = { start: 610.6, end: 613 };

  it('accepts a year that overlaps the chapter', () => {
    expect(yearFitsChapter(610, chapter)).toBe(true);
    expect(yearFitsChapter(612, chapter)).toBe(true);
  });

  it('rejects a year outside it (the end is exclusive)', () => {
    expect(yearFitsChapter(613, chapter)).toBe(false);
    expect(yearFitsChapter(609, chapter)).toBe(false);
  });
});

describe('formatRanges', () => {
  it('collapses runs', () => {
    expect(formatRanges([5, 1, 2, 3, 9, 10])).toBe('1–3, 5, 9–10');
    expect(formatRanges([])).toBe('none');
  });
});
