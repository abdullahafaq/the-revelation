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
  { number: 16, name: 'An-Nahl', arabic: 'النحل', meaning: 'The Bee', versesCount: 128, place: 'makkah' },
  { number: 18, name: 'Al-Kahf', arabic: 'الكهف', meaning: 'The Cave', versesCount: 110, place: 'makkah' },
  { number: 27, name: 'An-Naml', arabic: 'النمل', meaning: 'The Ant', versesCount: 93, place: 'makkah' },
  { number: 34, name: 'Saba', arabic: 'سبأ', meaning: 'Sheba', versesCount: 54, place: 'makkah' },
  { number: 36, name: 'Ya-Sin', arabic: 'يس', meaning: 'Ya Sin', versesCount: 83, place: 'makkah' },
  { number: 48, name: 'Al-Fath', arabic: 'الفتح', meaning: 'The Victory', versesCount: 29, place: 'madinah' },
  {
    number: 55,
    name: 'Ar-Rahman',
    arabic: 'الرحمن',
    meaning: 'The Beneficent',
    versesCount: 78,
    place: 'madinah',
  },
  {
    number: 87,
    name: "Al-A'la",
    arabic: 'الأعلى',
    meaning: 'The Most High',
    versesCount: 19,
    place: 'makkah',
  },
  { number: 92, name: 'Al-Layl', arabic: 'الليل', meaning: 'The Night', versesCount: 21, place: 'makkah' },
  { number: 96, name: 'Al-Alaq', arabic: 'العلق', meaning: 'The Clot', versesCount: 19, place: 'makkah' },
  {
    number: 108,
    name: 'Al-Kawthar',
    arabic: 'الكوثر',
    meaning: 'The Abundance',
    versesCount: 3,
    place: 'makkah',
  },
  {
    number: 113,
    name: 'Al-Falaq',
    arabic: 'الفلق',
    meaning: 'The Daybreak',
    versesCount: 5,
    place: 'makkah',
  },
];

const ALIASES: Record<string, number> = {
  yaseen: 36,
  yasin: 36,
  kahaf: 18,
  fateha: 1,
  fatiha: 1,
  kawsar: 108,
  baqra: 2,
  rehman: 55,
};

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

  it('handles small typos (1 edit on 5–8 letter bare names) without false positives', () => {
    expect(matchSurahs(SAMPLE, 'fatiha').map((c) => c.number)).toEqual([1]);
    expect(matchSurahs(SAMPLE, 'baqara').map((c) => c.number)).toEqual([2]);
    expect(matchSurahs(SAMPLE, 'rahmn').map((c) => c.number)).toEqual([55]);
  });

  it('matches common alternate spellings via aliases while keeping false-positive words empty', () => {
    expect(matchSurahs(SAMPLE, 'yaseen', 8, ALIASES).map((c) => c.number)).toEqual([36]);
    expect(matchSurahs(SAMPLE, 'kahaf', 8, ALIASES).map((c) => c.number)).toEqual([18]);
    expect(matchSurahs(SAMPLE, 'fateha', 8, ALIASES).map((c) => c.number)).toEqual([1]);
    expect(matchSurahs(SAMPLE, 'kawsar', 8, ALIASES).map((c) => c.number)).toEqual([108]);
    expect(matchSurahs(SAMPLE, 'baqra', 8, ALIASES).map((c) => c.number)).toEqual([2]);
    expect(matchSurahs(SAMPLE, 'rehman', 8, ALIASES).map((c) => c.number)).toEqual([55]);
    for (const word of ['allah', 'faith', 'name', 'sabr', 'path']) {
      expect(matchSurahs(SAMPLE, word, 8, ALIASES), word).toEqual([]);
    }
  });

  it('ignores a spaced article the surah name does not have', () => {
    expect(matchSurahs(SAMPLE, 'Al yaseen', 8, ALIASES).map((c) => c.number)).toEqual([36]);
    expect(matchSurahs(SAMPLE, 'al yasin').map((c) => c.number)).toEqual([36]);
    expect(matchSurahs(SAMPLE, 'an nahl').map((c) => c.number)).toEqual([16]);
  });

  it('does not fuzzy-match common words to unrelated surahs', () => {
    for (const word of ['allah', 'faith', 'name', 'sabr', 'path']) {
      expect(matchSurahs(SAMPLE, word), word).toEqual([]);
    }
  });

  it('never lets a fuzzy hit outrank an exact or prefix hit', () => {
    const list: SearchChapter[] = [
      { number: 1, name: 'Al-Fatiho', arabic: 'أ', meaning: 'Fuzzy', versesCount: 10, place: 'makkah' },
      { number: 10, name: 'Al-Fatihah', arabic: 'ب', meaning: 'Prefix', versesCount: 10, place: 'makkah' },
      { number: 20, name: 'Fatiha', arabic: 'ت', meaning: 'Exact', versesCount: 10, place: 'makkah' },
    ];
    expect(matchSurahs(list, 'fatiha').map((c) => c.number)).toEqual([20, 10, 1]);
  });

  it('returns empty for blank queries or no matches', () => {
    expect(matchSurahs(SAMPLE, '')).toEqual([]);
    expect(matchSurahs(SAMPLE, 'zzzzzz')).toEqual([]);
  });
});
