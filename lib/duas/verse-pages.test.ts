import { describe, expect, it } from 'vitest';
import type { Verse } from '../qf/types.ts';
import { cutRange, pageId, pagesFor } from './verse-pages.ts';

const verse = (surah: number, number: number): Verse => ({
  key: `${surah}:${number}`,
  number,
  text: 'x',
  words: [],
  translation: 't',
  page: 1,
  juz: 1,
  hizb: 1,
  sajdah: false,
});

describe('pagesFor', () => {
  it('asks once for keys that share a surah page', () => {
    expect(pagesFor(['2:201', '2:250', '2:127-129'])).toEqual([
      { surah: 2, page: 5 },
      { surah: 2, page: 3 },
    ]);
  });

  it('asks for every page a range crosses', () => {
    expect(pagesFor(['2:49-51'])).toEqual([
      { surah: 2, page: 1 },
      { surah: 2, page: 2 },
    ]);
  });

  it('keeps different surahs apart', () => {
    expect(pagesFor(['3:8', '7:23'])).toHaveLength(2);
  });
});

describe('cutRange', () => {
  const pages = new Map([
    [pageId({ surah: 2, page: 1 }), [48, 49, 50].map((n) => verse(2, n))],
    [pageId({ surah: 2, page: 2 }), [51, 52].map((n) => verse(2, n))],
  ]);

  it('cuts the range from the pages, across a page break', () => {
    expect(cutRange('2:49-51', pages)?.map((v) => v.number)).toEqual([49, 50, 51]);
  });

  it('is null when a page was not loaded or an ayah is missing', () => {
    expect(cutRange('2:101', pages)).toBeNull();
    expect(cutRange('2:51-53', pages)).toBeNull();
  });
});
