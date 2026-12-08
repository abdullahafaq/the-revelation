import type { IndexChapter, IndexJuz, IndexSurah, JuzRange, QuranIndexData, QuranOrder } from './index-types';

export interface IndexFilters {
  era?: 'makkah' | 'madinah';
  length?: 'short' | 'long';
  status?: 'read' | 'unread';
}

export interface IndexViewInput {
  data: QuranIndexData;
  order: QuranOrder;
  query: string;
  filters: IndexFilters;
  /** Surah number → when it was marked read; null while progress has not loaded (no ticks, no status filter). */
  read: Record<number, string> | null;
  last: { surah: number; ayah: number } | null;
  /** Hijri day (1–30) when it is Ramadan (or previewed), else null. */
  ramadanNight: number | null;
}

export interface SurahCard {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  place: 'makkah' | 'madinah';
  versesCount: number;
  /** Position in revelation order; the UI formats the ordinal. */
  revealed: number;
  hasStory: boolean;
  done: boolean;
  inProgress: boolean;
  /** 0 unless inProgress. */
  pct: number;
}

interface SurahGroup {
  /** Null for the mushaf list and for revelation-order surahs whose story is not written yet. */
  chapter: IndexChapter | null;
  count: number;
  /** The Hijrah moment: draw this group's heading as the painted banner. */
  divider: boolean;
  surahs: SurahCard[];
}

export interface JuzCard {
  number: number;
  name: string | null;
  transliteration: string;
  /** First three ranges in mushaf order, each with its surah's name. */
  ranges: (JuzRange & { surahName: string })[];
  /** Ranges beyond the first three. */
  more: number;
  done: boolean;
  /** 0–100. */
  pct: number;
  badge: 'tonight' | 'continue' | null;
}

export type IndexView = {
  /** Offer the Read / Not read chips: only once at least one surah is read. */
  showStatusFilters: boolean;
} & (
  | { kind: 'surahs'; total: number; groups: SurahGroup[] }
  | { kind: 'juz'; total: number; tonight: number | null; cards: JuzCard[] }
);

const SHORT_BELOW = 30;
const LONG_FROM = 100;
const MIN_PCT = 4;
const MAX_RANGES_SHOWN = 3;

const LATIN_NOISE = /[\s\-'’‘`ʿʾ]/gu;
// Tashkeel, tatweel and Quranic marks; the range stops short of the Arabic-Indic digits (U+0660–0669).
const ARABIC_MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/gu;

/** "١٨" and "۱۸" (Arabic-Indic and Persian digits) read as 18. */
function latinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (d) => String((d.codePointAt(0) ?? 0) & 0xf));
}

function normaliseLatin(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(LATIN_NOISE, '');
}

function stripArabicMarks(text: string): string {
  // Alef wasla and the hamzated alefs are typed as a plain alef.
  return text
    .normalize('NFC')
    .replace(ARABIC_MARKS, '')
    .replace(/[\u0671\u0622\u0623\u0625]/gu, '\u0627')
    .trim();
}

function matchesQuery(surah: IndexSurah, query: string): boolean {
  const trimmed = query.trim();
  if (trimmed === '') return true;
  if (String(surah.number) === latinDigits(trimmed)) return true;
  const latin = normaliseLatin(trimmed);
  if (latin !== '' && normaliseLatin(surah.name).includes(latin)) return true;
  if (surah.meaning.toLowerCase().includes(trimmed.toLowerCase())) return true;
  const arabic = stripArabicMarks(trimmed);
  return arabic !== '' && stripArabicMarks(surah.nameArabic).includes(arabic);
}

function matchesFilters(surah: IndexSurah, filters: IndexFilters, read: IndexViewInput['read']): boolean {
  if (filters.era && surah.place !== filters.era) return false;
  if (filters.length === 'short' && surah.versesCount >= SHORT_BELOW) return false;
  if (filters.length === 'long' && surah.versesCount < LONG_FROM) return false;
  if (read) {
    const isRead = surah.number in read;
    if (filters.status === 'read' && !isRead) return false;
    if (filters.status === 'unread' && isRead) return false;
  }
  return true;
}

function surahCard(surah: IndexSurah, read: IndexViewInput['read'], last: IndexViewInput['last']): SurahCard {
  const done = read !== null && surah.number in read;
  const inProgress = !done && last !== null && last.surah === surah.number && last.ayah > 1;
  const pct = inProgress && last ? Math.max(MIN_PCT, Math.round((last.ayah / surah.versesCount) * 100)) : 0;
  return {
    number: surah.number,
    name: surah.name,
    nameArabic: surah.nameArabic,
    meaning: surah.meaning,
    place: surah.place,
    versesCount: surah.versesCount,
    revealed: surah.revealed,
    hasStory: surah.hasStory,
    done,
    inProgress,
    pct,
  };
}

function revelationGroups(
  surahs: IndexSurah[],
  chapters: IndexChapter[],
  cards: Map<number, SurahCard>,
): SurahGroup[] {
  const byRevelation = [...surahs].sort((a, b) => a.revealed - b.revealed);
  const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
  const groups: { chapter: IndexChapter | null; items: IndexSurah[] }[] = [];
  const unplaced: IndexSurah[] = [];

  for (const surah of byRevelation) {
    const chapter = surah.chapter === null ? undefined : chapterById.get(surah.chapter);
    if (!chapter) {
      unplaced.push(surah);
      continue;
    }
    const current = groups[groups.length - 1];
    if (current?.chapter?.id === chapter.id) current.items.push(surah);
    else groups.push({ chapter, items: [surah] });
  }
  if (unplaced.length > 0) groups.push({ chapter: null, items: unplaced });

  let sawMakkan = false;
  let dividerPlaced = false;
  return groups.map(({ chapter, items }) => {
    const makkan = items.some((surah) => surah.place === 'makkah');
    let divider = false;
    if (chapter && !makkan && sawMakkan && !dividerPlaced) {
      divider = true;
      dividerPlaced = true;
    }
    if (makkan) sawMakkan = true;
    return {
      chapter,
      count: items.length,
      divider,
      surahs: items.map((surah) => cards.get(surah.number) as SurahCard),
    };
  });
}

function buildSurahView(input: IndexViewInput, last: IndexViewInput['last']) {
  const { data, order, query, filters, read } = input;
  const matching = data.surahs.filter(
    (surah) => matchesQuery(surah, query) && matchesFilters(surah, filters, read),
  );
  const cards = new Map(matching.map((surah) => [surah.number, surahCard(surah, read, last)]));
  const groups: SurahGroup[] =
    order === 'revelation'
      ? revelationGroups(matching, data.chapters, cards)
      : [{ chapter: null, count: matching.length, divider: false, surahs: [...cards.values()] }];
  return { total: matching.length, groups: groups.filter((group) => group.count > 0) };
}

function inRange(range: JuzRange, surah: number, ayah: number): boolean {
  return range.surah === surah && ayah >= range.from && ayah <= range.to;
}

function juzContaining(juzs: IndexJuz[], last: { surah: number; ayah: number }): number | null {
  const juz = juzs.find((candidate) =>
    candidate.ranges.some((range) => inRange(range, last.surah, last.ayah)),
  );
  return juz ? juz.number : null;
}

function isJuzDone(juz: IndexJuz, read: Record<number, string>): boolean {
  return juz.ranges.length > 0 && juz.ranges.every((range) => range.surah in read);
}

function currentJuz(
  juzs: IndexJuz[],
  read: Record<number, string> | null,
  last: IndexViewInput['last'],
  night: number | null,
): number | null {
  if (night !== null) return juzs.some((juz) => juz.number === night) ? night : null;
  if (last) {
    const containing = juzContaining(juzs, last);
    if (containing !== null) return containing;
  }
  if (read && Object.keys(read).length > 0) {
    return juzs.find((juz) => !isJuzDone(juz, read))?.number ?? null;
  }
  return null;
}

function buildJuzView(input: IndexViewInput, last: IndexViewInput['last']) {
  const { data, read, ramadanNight: night } = input;
  // Ayahs before each surah, to place a (surah, ayah) session on one running line.
  const before = new Map<number, number>();
  let running = 0;
  for (const surah of data.surahs) {
    before.set(surah.number, running);
    running += surah.versesCount;
  }
  const flat = (surah: number, ayah: number) => (before.get(surah) ?? 0) + ayah;
  const names = new Map(data.surahs.map((surah) => [surah.number, surah.name]));
  const current = currentJuz(data.juzs, read, last, night);

  const cards = data.juzs.map((juz): JuzCard => {
    const done = read !== null && isJuzDone(juz, read);
    const total = juz.ranges.reduce((sum, range) => sum + range.to - range.from + 1, 0);
    const readAyahs = read
      ? juz.ranges.reduce((sum, range) => (range.surah in read ? sum + range.to - range.from + 1 : sum), 0)
      : 0;
    let pct = done ? 100 : total > 0 ? Math.round((readAyahs / total) * 100) : 0;
    const first = juz.ranges[0];
    const final = juz.ranges[juz.ranges.length - 1];
    if (!done && juz.number === current && last && first && final && juzContaining([juz], last) !== null) {
      const start = flat(first.surah, first.from);
      const end = flat(final.surah, final.to);
      const position = Math.round(((flat(last.surah, last.ayah) - start) / Math.max(1, end - start)) * 100);
      pct = Math.max(pct, position);
    }
    const isCurrent = juz.number === current && !done;
    return {
      number: juz.number,
      name: juz.name,
      transliteration: juz.transliteration,
      ranges: juz.ranges
        .slice(0, MAX_RANGES_SHOWN)
        .map((range) => ({ ...range, surahName: names.get(range.surah) ?? '' })),
      more: Math.max(0, juz.ranges.length - MAX_RANGES_SHOWN),
      done,
      pct,
      badge: isCurrent ? (night !== null ? 'tonight' : 'continue') : null,
    };
  });
  return { total: cards.length, tonight: night, cards };
}

/** Everything /quran draws for the chosen order, query and filters. Pure; copy is filled in by the UI. */
export function buildIndexView(input: IndexViewInput): IndexView {
  // Until progress loads there is no session either: nothing to tick or resume.
  const last = input.read ? input.last : null;
  const showStatusFilters = input.read !== null && Object.keys(input.read).length > 0;
  if (input.order === 'juz') return { showStatusFilters, kind: 'juz', ...buildJuzView(input, last) };
  return { showStatusFilters, kind: 'surahs', ...buildSurahView(input, last) };
}
