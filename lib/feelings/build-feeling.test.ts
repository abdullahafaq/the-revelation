import { describe, expect, it } from 'vitest';
import type { Feeling } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { buildFeeling, buildFeelingSummaries, feelingVerseKeys } from './build-feeling.ts';

const verse = (key: string, translation: string): Verse => {
  const [, number = ''] = key.split(':');
  return {
    key,
    number: Number(number),
    text: 'x',
    words: [],
    translation,
    page: 1,
    juz: 1,
    hizb: 1,
    sajdah: false,
  };
};
const chapter = (number: number, nameSimple: string): Chapter => ({
  number,
  nameSimple,
  nameArabic: 'س',
  nameTranslated: 'm',
  versesCount: 300,
  revelationPlace: 'makkah',
  revelationOrder: number,
  bismillahPre: true,
  pages: [1, 1],
});

const occasion = (kind: 'story' | 'about') => ({ kind, text: 'text', source: 'source' });
const feeling: Feeling = {
  slug: 'afraid',
  status: 'draft',
  label: 'Afraid',
  arabic: 'خوف',
  line: 'line',
  steps: [
    { verses: '9:40', occasion: occasion('story') },
    { verses: '20:46-47', occasion: occasion('about') },
    { verses: '3:173', occasion: occasion('story') },
  ],
  dua: { verses: '3:173', who: 'who', context: 'context', link: 'hasbuna' },
};
const qf = [chapter(3, 'Aal-Imran'), chapter(9, 'At-Tawbah'), chapter(20, 'Ta-Ha')];
const ayahs = new Map([
  ['9:40', [verse('9:40', 'a')]],
  ['20:46-47', [verse('20:46', 'b'), verse('20:47', 'c')]],
  ['3:173', [verse('3:173', 'd')]],
]);

describe('feelingVerseKeys', () => {
  it('lists each key once, though the dua repeats a step', () => {
    expect(feelingVerseKeys(feeling)).toEqual(['9:40', '20:46-47', '3:173']);
  });
});

describe('buildFeeling', () => {
  const view = buildFeeling({ feeling, qf, ayahs });

  it('makes three steps and a dua from QF names and ayahs', () => {
    expect(view.steps.map((s) => s.surahName)).toEqual(['At-Tawbah', 'Ta-Ha', 'Aal-Imran']);
    expect(view.steps[1]?.ayah.translation).toBe('b c');
    expect(view.steps[1]?.ayah.ref).toBe('Ta-Ha 20:46–47');
    expect(view.steps[1]?.key).toBe('20:46–47');
    expect(view.steps[1]?.firstAyah).toBe(46);
    expect(view.dua.surah).toBe(3);
  });

  it('gives the dua its own who and the surah as its story', () => {
    expect(view.dua.who).toBe('who');
    expect(view.dua.occasion).toEqual({ kind: 'dua', text: 'context', source: null });
    expect(view.steps.every((s) => s.who === null)).toBe(true);
  });

  it('carries the draft status and the dua link', () => {
    expect(view.draft).toBe(true);
    expect(view.duaLink).toBe('hasbuna');
    expect(buildFeeling({ feeling: { ...feeling, status: 'reviewed' }, qf, ayahs }).draft).toBe(false);
  });

  it('has no link when the dua has none', () => {
    const { link: _link, ...dua } = feeling.dua;
    expect(buildFeeling({ feeling: { ...feeling, dua }, qf, ayahs }).duaLink).toBeNull();
  });

  it('falls back to the surah number when QF has no name for it', () => {
    expect(buildFeeling({ feeling, qf: [], ayahs }).steps[0]?.surahName).toBe('9');
  });

  it('throws when an ayah was not loaded, so a gap is never cached', () => {
    expect(() => buildFeeling({ feeling, qf, ayahs: new Map() })).toThrow();
  });
});

describe('buildFeelingSummaries', () => {
  it('keeps what the grid shows, in order', () => {
    expect(buildFeelingSummaries([feeling])).toEqual([
      { slug: 'afraid', label: 'Afraid', arabic: 'خوف', line: 'line' },
    ]);
  });
});
