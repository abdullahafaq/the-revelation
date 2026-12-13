import { describe, expect, it } from 'vitest';
import en from '../../content/copy/en.json';
import type { Goal, ReadingSession } from '../progress/types';
import type { Portion } from './portion';
import type { TodayData, TodaySurah } from './types';
import { continuesPortion, progressView, surahOf } from './view';

const surah = (number: number) => ({ number }) as TodaySurah;

it('finds a surah by its number, first and last included', () => {
  const surahs = Array.from({ length: 114 }, (_, i) => surah(i + 1));
  for (const n of [1, 67, 114]) expect(surahOf({ surahs }, n).number).toBe(n);
});

describe('continuesPortion', () => {
  const portion: Portion = {
    kind: 'juz',
    juz: 3,
    day: 4,
    start: { surah: 2, ayah: 280 },
    end: { surah: 3, ayah: 20 },
    ayahs: 27,
  };
  const at = (s: number, ayah: number) => continuesPortion(portion, { surah: s, ayah });

  it('holds inside the portion and at both edges, across surahs', () => {
    expect([at(2, 280), at(2, 286), at(3, 1), at(3, 20)]).toEqual([true, true, true, true]);
  });

  it('fails one ayah either side, and in another surah', () => {
    expect([at(2, 279), at(3, 21), at(1, 7), at(4, 1)]).toEqual([false, false, false, false]);
  });

  it('holds for a portion spanning a whole surah in the middle', () => {
    const wide: Portion = { ...portion, start: { surah: 110, ayah: 2 }, end: { surah: 112, ayah: 1 } };
    expect(continuesPortion(wide, { surah: 111, ayah: 5 })).toBe(true);
  });

  it('always holds at own pace, and never with no session', () => {
    const own: Portion = { kind: 'own', start: { surah: 18, ayah: 10 } };
    expect(continuesPortion(own, { surah: 18, ayah: 10 })).toBe(true);
    expect(continuesPortion(own, null)).toBe(false);
    expect(continuesPortion(portion, null)).toBe(false);
  });
});

describe('the reading button', () => {
  const data = {
    content: { links: { journey: '/journey' }, reflectSurah: 1 },
    surahs: [7, 286, 200].map((ayahs, i) => ({
      number: i + 1,
      name: `Surah ${i + 1}`,
      nameArabic: '',
      meaning: '',
      ayahs,
      line: '',
      hasStory: false,
      chapter: 1,
    })),
    juzs: [],
    revelationOrder: [1, 2, 3],
    chapters: [],
    stories: {},
    signIn: false,
  } as unknown as TodayData;
  const at = '2026-12-08T09:00:00.000Z';
  const view = (last: Omit<ReadingSession, 'at'> | null, goal: Goal | null = null) =>
    progressView(
      data,
      en.today,
      new Date(2026, 11, 8, 9),
      { read: { 1: at }, last: last ? { ...last, at } : null, goal, note: null },
      { kind: 'none' },
    );

  it('continues at the session inside the portion, with no separate Continue card', () => {
    const { reading, continueReading } = view({ surah: 2, ayah: 40 });
    expect(reading.start.href).toBe('/quran/2#ayah-40');
    expect(reading.start.label).toContain('Surah 2 40');
    expect(continueReading).toBeNull();
  });

  it('starts the portion and keeps the Continue card for a session elsewhere', () => {
    const { reading, continueReading } = view({ surah: 3, ayah: 12 });
    expect(reading.start).toEqual({ label: en.today.startReadingButton, href: '/quran/2' });
    expect(continueReading?.href).toBe('/quran/3#ayah-12');
  });

  it('continues at own pace wherever the session is, and starts with none', () => {
    const own: Goal = { kind: 'own', createdAt: at };
    expect(view({ surah: 3, ayah: 12 }, own)).toMatchObject({
      reading: { start: { href: '/quran/3#ayah-12' } },
      continueReading: null,
    });
    expect(view(null, own).reading.start.label).toBe(en.today.startReadingButton);
    expect(view(null).reading.start.label).toBe(en.today.startReadingButton);
  });

  it('asks for a pace only until a goal is set', () => {
    expect(view(null).reading.goalLink).toBe(en.today.pickPaceLink);
    expect(view(null, { kind: 'surah', createdAt: at }).reading.goalLink).toBe(en.today.changeGoalLink);
  });
});
