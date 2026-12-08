import { describe, expect, it } from 'vitest';
import { juzNameFromWords, mergeJuzs, mergeSurahs, toIndexChapter } from './index-data.ts';

const words = [1, 2, 3, 4].map((position) => ({ position, text: `w${position}` }));

describe('juzNameFromWords', () => {
  it('joins the named span with single spaces', () => {
    expect(
      juzNameFromWords(words, { juz: 1, nameFrom: '1:1', word: 2, words: 2, transliteration: 't' }),
    ).toBe('w2 w3');
    expect(juzNameFromWords(words, { juz: 1, nameFrom: '1:1', word: 1, transliteration: 't' })).toBe('w1');
  });

  it('drops the hizb sign QF puts inside a word', () => {
    const marked = [{ position: 1, text: '\u06DE w1' }];
    expect(juzNameFromWords(marked, { juz: 2, nameFrom: '2:142', word: 1, transliteration: 't' })).toBe('w1');
  });

  it('gives null when a word is missing', () => {
    expect(
      juzNameFromWords(words, { juz: 1, nameFrom: '1:1', word: 4, words: 2, transliteration: 't' }),
    ).toBeNull();
    expect(juzNameFromWords([], { juz: 1, nameFrom: '1:1', word: 1, transliteration: 't' })).toBeNull();
  });
});

describe('mergeSurahs', () => {
  const meta = [1, 2].map((number) => ({
    number,
    versesCount: number * 10,
    revelationPlace: 'makkah' as const,
    revelationOrder: number,
    bismillahPre: true,
    pages: [1, 1] as [number, number],
    juz: [1],
  }));
  const qf = [1, 2].map((number) => ({
    number,
    nameSimple: `n${number}`,
    nameArabic: `a${number}`,
    nameTranslated: `m${number}`,
  }));

  it('combines QF names with our metadata and content', () => {
    const [first, second] = mergeSurahs({
      qf,
      meta,
      revelationOrder: [2, 1],
      chapterOf: new Map([[2, 5]]),
      withStory: new Set([2]),
    });
    expect(first).toMatchObject({ number: 1, revealed: 2, chapter: null, hasStory: false, versesCount: 10 });
    expect(second).toMatchObject({ number: 2, revealed: 1, chapter: 5, hasStory: true, name: 'n2' });
  });

  it('throws when QF lacks a chapter', () => {
    expect(() =>
      mergeSurahs({ qf: [], meta, revelationOrder: [1, 2], chapterOf: new Map(), withStory: new Set() }),
    ).toThrow(/no chapter 1/);
  });
});

describe('mergeJuzs', () => {
  it('attaches names and transliterations, null when unresolved', () => {
    const juzs = [1, 2].map((number) => ({ number, ranges: [{ surah: 1, from: 1, to: 2 }] }));
    const names = [1, 2].map((juz) => ({ juz, nameFrom: '1:1', word: 1, transliteration: `t${juz}` }));
    const merged = mergeJuzs(juzs, names, new Map([[1, 'x']]));
    expect(merged.map((j) => [j.number, j.name, j.transliteration])).toEqual([
      [1, 'x', 't1'],
      [2, null, 't2'],
    ]);
  });
});

describe('toIndexChapter', () => {
  it('keeps the heading fields and the image', () => {
    const image = { src: '/a.webp', alt: 'a', width: 1, height: 2 };
    expect(toIndexChapter({ id: 3, title: 't', years: 'y', line: 'l' }, image)).toEqual({
      id: 3,
      title: 't',
      years: 'y',
      line: 'l',
      image,
    });
  });
});
