import { describe, expect, it } from 'vitest';
import { buildLocalResults, buildWordResults } from './results';
import type { SearchChapter, SearchStaticData } from './types';

const CHAPTERS: SearchChapter[] = [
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
];

const DATA: SearchStaticData = {
  search: {
    badges: { juzPrefix: 'J', story: '✦', page: '→' },
    defaults: [
      { id: 'story', badge: '✦', storyPart: 1, titleKey: 'storyTitle', subKey: 'storySub' },
      { id: 'feelings', badge: '♡', href: '/feelings', titleKey: 'feelingsTitle', subKey: 'feelingsSub' },
      { id: 'orders', badge: '⇅', orders: true, titleKey: 'ordersTitle', subKey: 'ordersSub' },
    ],
    pages: [
      { id: 'quran', href: '/quran', subKey: 'pageSubQuran' },
      { id: 'journey', href: '/journey', subKey: 'pageSubJourney' },
    ],
    shortcuts: [
      {
        id: 'journal',
        badge: '✎',
        href: '/profile',
        titleKey: 'journalTitle',
        subKey: 'journalSub',
        keywords: ['journal', 'bookmarks'],
      },
    ],
    aliases: {},
  },
  journeyChapters: [
    { id: 1, title: 'The first words', years: '610', line: 'Cave Hira', storyPart: 1 },
    { id: 7, title: 'The Hijrah', years: '622', line: 'Road north', storyPart: 4 },
  ],
  storyParts: [
    { part: 1, title: 'The first words', years: '610' },
    { part: 4, title: 'The Hijrah', years: '622' },
  ],
  navLabels: { quran: 'Quran', journey: 'Journey' },
};

const COPY: Record<string, string> = {
  tonightJuzTitle: 'Tonight · Juz {n}',
  juzTitle: 'Juz {n}',
  continueReadingPrefix: 'Continue',
  ayahPrefix: 'Ayah {n}',
  surahTitleFallback: 'Surah {n}',
  surahResultSub: '{meaning} · {n} ayahs · {era}',
  surahMetaSub: '{n} ayahs · {era}',
  juzResultSub: '{from} to {to} · {n} surahs',
  juzSingleSub: '{surah} {ref}',
  juzFallbackSub: '{n} surahs',
  storyTitle: 'Story',
  storySub: 'Part 1',
  feelingsTitle: 'Feelings',
  feelingsSub: 'For how you feel',
  ordersTitle: 'Orders',
  ordersSub: 'Two orders',
  storyChapterSub: 'Story · {n} · {years}',
  journalTitle: 'Journal',
  journalSub: 'Profile',
  pageSubQuran: 'All surahs',
  pageSubJourney: '23 years',
  eraMakkan: 'Makkan',
  eraMadani: 'Madani',
};

describe('buildLocalResults', () => {
  it('shows defaults on empty query, adding Tonight only in Ramadan and Continue when present', () => {
    const plain = buildLocalResults({
      query: '',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(plain.map((r) => r.href)).toEqual(['/story?part=1', '/feelings', '/#inside']);

    const full = buildLocalResults({
      query: '',
      chapters: CHAPTERS,
      context: { lastSession: { surah: 2, ayah: 142 }, ramadanNight: 12 },
      data: DATA,
      copy: COPY,
    });
    expect(full[0]?.badge).toBe('J12');
    expect(full[1]?.href).toBe('/quran/2#ayah-142');
    expect(full[1]?.sub).toContain('Continue');
  });

  it('resolves numeric verse keys and clamps ayahs past the surah end', () => {
    const res = buildLocalResults({
      query: '2:255',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(res).toHaveLength(1);
    expect(res[0]?.href).toBe('/quran/2#ayah-255');
    expect(res[0]?.title).toBe('Al-Baqarah');

    const clamped = buildLocalResults({
      query: '1:999',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(clamped[0]?.href).toBe('/quran/1#ayah-7');
  });

  it('resolves named verse keys like "baqarah 255" using readerHref', () => {
    const res = buildLocalResults({
      query: 'baqarah 255',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(res[0]?.href).toBe('/quran/2#ayah-255');
    expect(res[0]?.sub).toContain('Ayah 255');
  });

  it('works for numbers, verse keys and juz even before chapters have loaded', () => {
    const verse = buildLocalResults({
      query: '2:255',
      chapters: null,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(verse[0]?.href).toBe('/quran/2#ayah-255');
    expect(verse[0]?.title).toBe('Surah 2');

    const juz = buildLocalResults({
      query: 'juz 1',
      chapters: null,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(juz[0]?.href).toBe('/quran/1');
    expect(juz[0]?.badge).toBe('J1');
  });

  it('deduplicates story chapters and story parts that point at the same part', () => {
    const res = buildLocalResults({
      query: 'hijrah',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(res.filter((r) => r.href === '/story?part=4')).toHaveLength(1);
  });

  it('matches page jumps and shortcuts', () => {
    const pages = buildLocalResults({
      query: 'qur',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(pages.some((r) => r.href === '/quran')).toBe(true);

    const shortcuts = buildLocalResults({
      query: 'bookm',
      chapters: CHAPTERS,
      context: { lastSession: null, ramadanNight: null },
      data: DATA,
      copy: COPY,
    });
    expect(shortcuts.some((r) => r.href === '/profile')).toBe(true);
  });
});

describe('buildWordResults', () => {
  it('formats word matches with verse-key badges, readerHref links and limit', () => {
    const rows = buildWordResults(
      [
        { key: '2:255', surah: 2, ayah: 255, text: 'Allah - there is no deity except Him.' },
        { key: '1:1', surah: 1, ayah: 1, text: 'In the name of Allah.' },
      ],
      CHAPTERS,
      COPY,
      1,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      badge: '2:255',
      title: 'Al-Baqarah',
      href: '/quran/2#ayah-255',
      isQuranText: true,
    });
  });
});
