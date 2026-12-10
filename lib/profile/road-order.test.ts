import { describe, expect, it } from 'vitest';
import type { Stretch } from '../content/schemas.ts';
import type { JuzMeta } from '../quran/meta.ts';
import type { RoadChapter } from './chapter.ts';
import {
  MUSHAF_ORDER,
  mushafSectionTitle,
  roadOrderSurahs,
  roadSigns,
  stretchForSurah,
  surahJuz,
} from './road-order.ts';

const JUZS: JuzMeta[] = [
  {
    number: 1,
    ranges: [
      { surah: 1, from: 1, to: 7 },
      { surah: 2, from: 1, to: 141 },
    ],
  },
  { number: 5, ranges: [{ surah: 4, from: 24, to: 147 }] },
  {
    number: 6,
    ranges: [
      { surah: 4, from: 148, to: 176 },
      { surah: 5, from: 1, to: 81 },
    ],
  },
  {
    number: 15,
    ranges: [
      { surah: 17, from: 1, to: 111 },
      { surah: 18, from: 1, to: 74 },
    ],
  },
  {
    number: 16,
    ranges: [
      { surah: 18, from: 75, to: 110 },
      { surah: 19, from: 1, to: 98 },
    ],
  },
];

const STRETCHES: Stretch[] = [
  { id: 1, j0: 1, j1: 5, fromSurah: 1, toSurah: 4, scene: 'scene.desert-night' },
  { id: 2, j0: 6, j1: 10, fromSurah: 5, toSurah: 9, scene: 'scene.hira-night' },
  { id: 3, j0: 11, j1: 15, fromSurah: 10, toSurah: 18, scene: 'scene.makkah-predawn' },
  { id: 4, j0: 16, j1: 20, fromSurah: 18, toSurah: 29, scene: 'scene.hijrah-dusk' },
];

const CHAPTERS: RoadChapter[] = [
  { title: 'The first words', startYear: '610', surahs: [96, 68] },
  { title: 'The open call', startYear: '613', surahs: [73, 74] },
];

describe('roadOrderSurahs', () => {
  it('returns the revelation order in rev mode and 1..114 in juz (mushaf) mode', () => {
    const rev = [96, 68, 73];
    expect(roadOrderSurahs('rev', rev)).toBe(rev);
    const mushaf = roadOrderSurahs('juz', rev);
    expect(mushaf).toBe(MUSHAF_ORDER);
    expect(mushaf).toHaveLength(114);
    expect(mushaf[0]).toBe(1);
    expect(mushaf[113]).toBe(114);
  });
});

describe('surahJuz and stretchForSurah', () => {
  it('picks the first juz a surah appears in, even when it spans two stretches', () => {
    expect(surahJuz(4, JUZS)).toBe(5);
    expect(surahJuz(5, JUZS)).toBe(6);
    // Surah 18 begins in juz 15 (stretch 3) and continues into juz 16 (stretch 4).
    expect(surahJuz(18, JUZS)).toBe(15);
    expect(stretchForSurah(18, JUZS, STRETCHES)?.id).toBe(3);
    expect(stretchForSurah(19, JUZS, STRETCHES)?.id).toBe(4);
    expect(surahJuz(99, JUZS)).toBeNull();
    expect(stretchForSurah(99, JUZS, STRETCHES)).toBeNull();
  });

  it('formats the stretch section title using Journey partTitle template', () => {
    expect(mushafSectionTitle(1, JUZS, STRETCHES, 'Juz {a}–{b}')).toBe('Juz 1–5');
    expect(mushafSectionTitle(5, JUZS, STRETCHES, 'Juz {a}–{b}')).toBe('Juz 6–10');
    expect(mushafSectionTitle(99, JUZS, STRETCHES, 'Juz {a}–{b}')).toBe('');
  });
});

describe('roadSigns', () => {
  it('places a sign when crossing into a new chapter in revelation mode', () => {
    const stops = [
      { surah: 96, read: true, current: false },
      { surah: 68, read: false, current: true },
      { surah: 73, read: false, current: false },
    ];
    expect(
      roadSigns('rev', stops, CHAPTERS, JUZS, STRETCHES, {
        revSign: '{chapter} · {year}',
        mushafPartTitle: 'Juz {a}–{b}',
      }),
    ).toEqual([{ index: 2, text: 'The open call · 613' }]);
  });

  it('places a sign when crossing into a new five-juz stretch in mushaf mode', () => {
    const stops = [
      { surah: 4, read: true, current: false },
      { surah: 5, read: false, current: true },
      { surah: 18, read: false, current: false },
      { surah: 19, read: false, current: false },
    ];
    expect(
      roadSigns('juz', stops, CHAPTERS, JUZS, STRETCHES, {
        revSign: '{chapter} · {year}',
        mushafPartTitle: 'Juz {a}–{b}',
      }),
    ).toEqual([
      { index: 1, text: 'Juz 6–10' },
      { index: 2, text: 'Juz 11–15' },
      { index: 3, text: 'Juz 16–20' },
    ]);
  });
});
