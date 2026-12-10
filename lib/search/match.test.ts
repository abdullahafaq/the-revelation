import { describe, expect, it } from 'vitest';
import { matchSurahs } from './match';
import type { SearchChapter } from './types';

const SAMPLE: SearchChapter[] = [
  {
    number: 1,
    name: 'Al-Fatihah',
    arabic: 'الفاتحة',
    meaning: 'The Opener',
    versesCount: 7,
    place: 'makkah',
  },
  { number: 2, name: 'Al-Baqarah', arabic: 'البقرة', meaning: 'The Cow', versesCount: 286, place: 'madinah' },
  { number: 18, name: 'Al-Kahf', arabic: 'الكهف', meaning: 'The Cave', versesCount: 110, place: 'makkah' },
  { number: 36, name: 'Ya-Sin', arabic: 'يس', meaning: 'Ya Sin', versesCount: 83, place: 'makkah' },
  {
    number: 55,
    name: 'Ar-Rahman',
    arabic: 'الرحمن',
    meaning: 'The Beneficent',
    versesCount: 78,
    place: 'madinah',
  },
  { number: 96, name: 'Al-Alaq', arabic: 'العلق', meaning: 'The Clot', versesCount: 19, place: 'makkah' },
];

describe('matchSurahs', () => {
  it('matches transliterated names with or without the Arabic article and punctuation', () => {
    expect(matchSurahs(SAMPLE, 'baqarah').map((c) => c.number)).toEqual([2]);
    expect(matchSurahs(SAMPLE, 'Al-Baqarah').map((c) => c.number)).toEqual([2]);
    expect(matchSurahs(SAMPLE, 'yasin').map((c) => c.number)).toEqual([36]);
    expect(matchSurahs(SAMPLE, 'rahman').map((c) => c.number)).toEqual([55]);
  });

  it('matches English meanings and Arabic names with or without marks', () => {
    expect(matchSurahs(SAMPLE, 'cave').map((c) => c.number)).toEqual([18]);
    expect(matchSurahs(SAMPLE, 'البقرة').map((c) => c.number)).toEqual([2]);
    expect(matchSurahs(SAMPLE, 'الْكَهْف').map((c) => c.number)).toEqual([18]);
  });

  it('handles small typos via bounded edit distance on 4+ character queries', () => {
    expect(matchSurahs(SAMPLE, 'kahaf').map((c) => c.number)).toEqual([18]);
    expect(matchSurahs(SAMPLE, 'fatiha').map((c) => c.number)).toEqual([1]);
    expect(matchSurahs(SAMPLE, 'baqra').map((c) => c.number)).toEqual([2]);
  });

  it('ranks exact and prefix matches ahead of contains and fuzzy matches', () => {
    const list: SearchChapter[] = [
      {
        number: 10,
        name: 'Al-Alpha',
        arabic: 'أ',
        meaning: 'Contains beta',
        versesCount: 10,
        place: 'makkah',
      },
      { number: 20, name: 'Beta', arabic: 'ب', meaning: 'Second', versesCount: 10, place: 'makkah' },
      { number: 30, name: 'Al-Betan', arabic: 'ت', meaning: 'Third', versesCount: 10, place: 'makkah' },
    ];
    expect(matchSurahs(list, 'beta').map((c) => c.number)).toEqual([20, 30, 10]);
  });

  it('returns empty for blank queries or no matches', () => {
    expect(matchSurahs(SAMPLE, '')).toEqual([]);
    expect(matchSurahs(SAMPLE, 'zzzzzz')).toEqual([]);
  });
});
