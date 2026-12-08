import { describe, expect, it } from 'vitest';
import type { IndexChapter, IndexSurah, QuranIndexData } from './index-types';
import { buildIndexView, type IndexView, type IndexViewInput } from './index-view';

const image = { src: 'x', width: 1, height: 1 };
const chapter = (id: number): IndexChapter => ({ id, title: `c${id}`, years: '', line: '', image });
const surah = (over: Partial<IndexSurah> & Pick<IndexSurah, 'number'>): IndexSurah => ({
  name: `S${over.number}`,
  nameArabic: 'س',
  meaning: 'm',
  versesCount: 50,
  place: 'makkah',
  revealed: over.number,
  chapter: 1,
  hasStory: false,
  ...over,
});

const data: QuranIndexData = {
  surahs: [
    surah({
      number: 1,
      name: 'Al-Fātiḥah',
      nameArabic: 'ٱلْفَاتِحَةِ',
      meaning: 'The Opener',
      versesCount: 7,
      revealed: 5,
      chapter: 1,
    }),
    surah({
      number: 2,
      name: 'Al-Baqarah',
      nameArabic: 'ٱلْبَقَرَةِ',
      meaning: 'The Cow',
      versesCount: 286,
      place: 'madinah',
      revealed: 6,
      chapter: 2,
    }),
    surah({
      number: 3,
      name: "Ali 'Imran",
      meaning: 'Family of Imran',
      versesCount: 200,
      place: 'madinah',
      revealed: 7,
      chapter: 2,
    }),
    surah({ number: 4, name: 'An-Nisa', versesCount: 30, place: 'madinah', revealed: 8, chapter: null }),
    surah({ number: 5, name: 'Al-Alaq', meaning: 'The Clot', versesCount: 19, revealed: 1, chapter: 1 }),
    surah({ number: 6, name: 'Al-Qalam', versesCount: 52, revealed: 2, chapter: 1 }),
  ],
  juzs: [
    {
      number: 1,
      name: null,
      transliteration: 'Alif',
      ranges: [
        { surah: 1, from: 1, to: 7 },
        { surah: 2, from: 1, to: 141 },
      ],
    },
    {
      number: 2,
      name: null,
      transliteration: 'Sayaqul',
      ranges: [
        { surah: 2, from: 142, to: 286 },
        { surah: 3, from: 1, to: 92 },
        { surah: 4, from: 1, to: 10 },
        { surah: 5, from: 1, to: 19 },
        { surah: 6, from: 1, to: 5 },
      ],
    },
    { number: 3, name: null, transliteration: 'Tilka', ranges: [{ surah: 6, from: 6, to: 52 }] },
  ],
  chapters: [chapter(1), chapter(2)],
};

const base: IndexViewInput = {
  data,
  order: 'mushaf',
  query: '',
  filters: {},
  read: {},
  last: null,
  ramadanNight: null,
};

function surahsView(over: Partial<IndexViewInput>) {
  const view = buildIndexView({ ...base, ...over });
  if (view.kind !== 'surahs') throw new Error('expected surahs view');
  return view;
}
function juzView(over: Partial<IndexViewInput>) {
  const view: IndexView = buildIndexView({ ...base, order: 'juz', ...over });
  if (view.kind !== 'juz') throw new Error('expected juz view');
  return view;
}
const numbers = (view: ReturnType<typeof surahsView>) =>
  view.groups.flatMap((g) => g.surahs.map((s) => s.number));

describe('search', () => {
  it.each(['fatiha', 'al fatihah', 'Al-Fātiḥah', 'alfatihah', '1'])('finds Al-Fatihah by %s', (query) => {
    expect(numbers(surahsView({ query }))).toContain(1);
  });
  it('treats a number as exact', () => {
    expect(numbers(surahsView({ query: '2' }))).toEqual([2]);
  });
  it('ignores apostrophes and case in names', () => {
    expect(numbers(surahsView({ query: 'ALI IMRAN' }))).toEqual([3]);
  });
  it('matches the meaning', () => {
    expect(numbers(surahsView({ query: 'the cow' }))).toEqual([2]);
  });
  it('matches Arabic with or without tashkeel', () => {
    expect(numbers(surahsView({ query: 'الفاتحة' }))).toEqual([1]);
    expect(numbers(surahsView({ query: 'ٱلْبَقَرَةِ' }))).toEqual([2]);
  });
  it('reads Arabic-Indic and Persian digits as the surah number', () => {
    expect(numbers(surahsView({ query: '٢' }))).toEqual([2]);
    expect(numbers(surahsView({ query: '۳' }))).toEqual([3]);
  });
  it('returns nothing for a miss', () => {
    expect(surahsView({ query: 'zzz' }).total).toBe(0);
  });
});

describe('filters', () => {
  it('filters by era', () => {
    expect(numbers(surahsView({ filters: { era: 'madinah' } }))).toEqual([2, 3, 4]);
  });
  it('treats under 30 ayahs as short and 100+ as long', () => {
    expect(numbers(surahsView({ filters: { length: 'short' } }))).toEqual([1, 5]);
    expect(numbers(surahsView({ filters: { length: 'long' } }))).toEqual([2, 3]);
  });
  it('filters by status when progress is loaded', () => {
    const read = { 1: 'd' };
    expect(numbers(surahsView({ read, filters: { status: 'read' } }))).toEqual([1]);
    expect(numbers(surahsView({ read, filters: { status: 'unread' } }))).toEqual([2, 3, 4, 5, 6]);
  });
  it('offers status chips only once something is read', () => {
    expect(surahsView({ read: {} }).showStatusFilters).toBe(false);
    expect(surahsView({ read: { 1: 'd' } }).showStatusFilters).toBe(true);
  });
});

describe('before progress loads (read null)', () => {
  it('shows no ticks, no progress and ignores the status filter', () => {
    const view = surahsView({ read: null, last: { surah: 2, ayah: 10 }, filters: { status: 'read' } });
    expect(view.total).toBe(6);
    expect(view.showStatusFilters).toBe(false);
    expect(view.groups[0]?.surahs.every((s) => !s.done && !s.inProgress && s.pct === 0)).toBe(true);
  });
  it('shows no juz progress or badge from a session', () => {
    const cards = juzView({ read: null, last: { surah: 3, ayah: 5 } }).cards;
    expect(cards.every((c) => c.pct === 0 && c.badge === null)).toBe(true);
  });
});

describe('mushaf view', () => {
  it('is one group in surah order', () => {
    const view = surahsView({});
    expect(view.groups).toHaveLength(1);
    expect(numbers(view)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('revelation view', () => {
  it('groups consecutive runs by chapter, with unwritten stories trailing', () => {
    const view = surahsView({ order: 'revelation' });
    expect(view.groups.map((g) => [g.chapter?.id ?? null, g.surahs.map((s) => s.number), g.count])).toEqual([
      [1, [5, 6, 1], 3],
      [2, [2, 3], 2],
      [null, [4], 1],
    ]);
  });
  it('marks the first Madinan group as the divider, once', () => {
    const view = surahsView({ order: 'revelation' });
    expect(view.groups.map((g) => g.divider)).toEqual([false, true, false]);
  });
  it('has no divider without an earlier Makkan group', () => {
    const view = surahsView({ order: 'revelation', filters: { era: 'madinah' } });
    expect(view.groups.some((g) => g.divider)).toBe(false);
  });
  it('drops empty groups when filtering', () => {
    const view = surahsView({ order: 'revelation', query: 'qalam' });
    expect(view.groups).toHaveLength(1);
    expect(view.total).toBe(1);
  });
});

describe('surah cards', () => {
  it('marks read surahs done', () => {
    const card = surahsView({ read: { 1: 'd' } }).groups[0]?.surahs[0];
    expect(card?.done).toBe(true);
    expect(card?.inProgress).toBe(false);
  });
  it('computes progress for the session surah, with a 4% floor', () => {
    const mid = surahsView({ last: { surah: 2, ayah: 143 } }).groups[0]?.surahs[1];
    expect(mid).toMatchObject({ inProgress: true, pct: 50 });
    const early = surahsView({ last: { surah: 2, ayah: 2 } }).groups[0]?.surahs[1];
    expect(early?.pct).toBe(4);
  });
  it('is not in progress at ayah 1 or once read', () => {
    expect(surahsView({ last: { surah: 2, ayah: 1 } }).groups[0]?.surahs[1]?.inProgress).toBe(false);
    expect(
      surahsView({ read: { 2: 'd' }, last: { surah: 2, ayah: 9 } }).groups[0]?.surahs[1]?.inProgress,
    ).toBe(false);
  });
});

describe('juz view', () => {
  it('lists every juz and the plain count', () => {
    const view = juzView({});
    expect(view.cards).toHaveLength(3);
    expect(view.total).toBe(3);
    expect(view.tonight).toBeNull();
  });
  it('shows three ranges with surah names and counts the rest as more', () => {
    const [, two] = juzView({}).cards;
    expect(two?.ranges).toHaveLength(3);
    expect(two?.ranges[0]).toEqual({
      surah: 2,
      from: 142,
      to: 286,
      surahName: 'Al-Baqarah',
    });
    expect(two?.more).toBe(2);
  });
  it('is done when every surah it touches is read, with no badge', () => {
    const view = juzView({ read: { 1: 'd', 2: 'd' }, last: { surah: 2, ayah: 5 } });
    expect(view.cards[0]).toMatchObject({ done: true, pct: 100, badge: null });
  });
  it('measures pct as the share of ayahs in read surahs', () => {
    const [one] = juzView({ read: { 1: 'd' } }).cards;
    expect(one?.pct).toBe(Math.round((7 / 148) * 100));
  });
  it('Ramadan picks the juz of the night, ahead of a session', () => {
    const view = juzView({ ramadanNight: 3, last: { surah: 1, ayah: 2 }, read: { 1: 'd' } });
    expect(view.tonight).toBe(3);
    expect(view.cards.map((c) => c.badge)).toEqual([null, null, 'tonight']);
  });
  it('a session picks the juz containing it, with continue badge and position', () => {
    const view = juzView({ last: { surah: 2, ayah: 100 }, read: { 5: 'd' } });
    expect(view.cards.map((c) => c.badge)).toEqual(['continue', null, null]);
    expect(view.cards[0]?.pct).toBeGreaterThan(0);
  });
  it('with no session, picks the first unfinished juz once something is read', () => {
    const view = juzView({ read: { 1: 'd', 2: 'd' } });
    expect(view.cards.map((c) => c.badge)).toEqual([null, 'continue', null]);
  });
  it('has no current juz when nothing is read and there is no session', () => {
    expect(juzView({}).cards.every((c) => c.badge === null)).toBe(true);
  });
});
