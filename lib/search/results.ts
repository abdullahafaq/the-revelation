import { getChapterMeta, getJuzMeta } from '@/lib/quran/chapters';
import { ORDERS_EXPLAINER_HREF } from '@/lib/quran/links';
import { readerHref } from '@/lib/quran/route-params';
import { storyPartHref } from '@/lib/story/routes';
import { fill } from '@/lib/text/template';
import { matchSurahs } from './match';
import { type ParsedQuery, parseQuery } from './query';
import type { SearchChapter, SearchContext, SearchResultItem, SearchStaticData, WordMatch } from './types';

const MAX_LOCAL_RESULTS = 8;
const MAX_NAMED_VERSE_MATCHES = 3;

function clampAyah(ayah: number, versesCount: number): number {
  return Math.min(versesCount, Math.max(1, ayah));
}

function eraLabel(place: 'makkah' | 'madinah', copy: Readonly<Record<string, string>>): string {
  return place === 'madinah' ? (copy.eraMadani ?? '') : (copy.eraMakkan ?? '');
}

function surahRow(
  surahNumber: number,
  chaptersByNum: ReadonlyMap<number, SearchChapter>,
  copy: Readonly<Record<string, string>>,
  options: { prefix?: string; ayah?: number } = {},
): SearchResultItem | null {
  const meta = getChapterMeta().find((c) => c.number === surahNumber);
  if (!meta) return null;
  const chapter = chaptersByNum.get(surahNumber);
  const ayah = options.ayah !== undefined ? clampAyah(options.ayah, meta.versesCount) : undefined;
  const era = eraLabel(meta.revelationPlace, copy);
  const baseSub = chapter
    ? fill(copy.surahResultSub ?? '', { meaning: chapter.meaning, n: meta.versesCount, era })
    : fill(copy.surahMetaSub ?? '', { n: meta.versesCount, era });
  const sub = options.prefix ? `${options.prefix} · ${baseSub}` : baseSub;
  return {
    id: ayah ? `surah-${surahNumber}-${ayah}` : `surah-${surahNumber}`,
    badge: String(surahNumber),
    title: chapter ? chapter.name : fill(copy.surahTitleFallback ?? '', { n: surahNumber }),
    sub,
    arabic: chapter ? chapter.arabic : '',
    href: readerHref(surahNumber, ayah ?? 1),
  };
}

function juzRow(
  juzNumber: number,
  chaptersByNum: ReadonlyMap<number, SearchChapter>,
  badgePrefix: string,
  copy: Readonly<Record<string, string>>,
  tonight = false,
): SearchResultItem | null {
  const juz = getJuzMeta().find((j) => j.number === juzNumber);
  const first = juz?.ranges[0];
  const last = juz?.ranges.at(-1);
  if (!juz || !first || !last) return null;

  const firstChapter = chaptersByNum.get(first.surah);
  const lastChapter = chaptersByNum.get(last.surah);
  let sub: string;
  if (firstChapter && lastChapter) {
    if (juz.ranges.length === 1) {
      sub = fill(copy.juzSingleSub ?? '', {
        surah: firstChapter.name,
        ref: `${first.surah}:${first.from}–${last.to}`,
      });
    } else {
      sub = fill(copy.juzResultSub ?? '', {
        from: `${firstChapter.name} ${first.surah}:${first.from}`,
        to: `${lastChapter.name} ${last.surah}:${last.to}`,
        n: juz.ranges.length,
      });
    }
  } else {
    sub = fill(copy.juzFallbackSub ?? '', { n: juz.ranges.length });
  }

  return {
    id: tonight ? `juz-tonight-${juzNumber}` : `juz-${juzNumber}`,
    badge: `${badgePrefix}${juzNumber}`,
    title: fill(tonight ? (copy.tonightJuzTitle ?? '') : (copy.juzTitle ?? ''), { n: juzNumber }),
    sub,
    arabic: '',
    href: readerHref(first.surah, first.from),
  };
}

function defaultHref(entry: SearchStaticData['search']['defaults'][number]): string {
  if (entry.storyPart !== undefined) return storyPartHref(entry.storyPart);
  if (entry.orders) return ORDERS_EXPLAINER_HREF;
  return entry.href ?? '/';
}

function appendTextMatches(
  out: SearchResultItem[],
  raw: string,
  chapters: readonly SearchChapter[],
  chaptersByNum: ReadonlyMap<number, SearchChapter>,
  data: SearchStaticData,
  copy: Readonly<Record<string, string>>,
): void {
  const rawLower = raw.toLowerCase();

  for (const matched of matchSurahs(chapters, raw, MAX_LOCAL_RESULTS, data.search.aliases)) {
    const row = surahRow(matched.number, chaptersByNum, copy);
    if (row) out.push(row);
  }

  const seenStoryHref = new Set<string>();
  for (const ch of data.journeyChapters) {
    const inTitle = ch.title.toLowerCase().includes(rawLower);
    const inLine = rawLower.length > 2 && ch.line.toLowerCase().includes(rawLower);
    if (!inTitle && !inLine) continue;
    const href = storyPartHref(ch.storyPart);
    if (seenStoryHref.has(href)) continue;
    seenStoryHref.add(href);
    out.push({
      id: `chapter-${ch.id}`,
      badge: data.search.badges.story,
      title: ch.title,
      sub: fill(copy.storyChapterSub ?? '', { n: ch.id, years: ch.years }),
      arabic: '',
      href,
    });
  }

  for (const part of data.storyParts) {
    if (!part.title.toLowerCase().includes(rawLower)) continue;
    const href = storyPartHref(part.part);
    if (seenStoryHref.has(href)) continue;
    seenStoryHref.add(href);
    out.push({
      id: `story-part-${part.part}`,
      badge: data.search.badges.story,
      title: part.title,
      sub: fill(copy.storyChapterSub ?? '', { n: part.part, years: part.years }),
      arabic: '',
      href,
    });
  }

  for (const page of data.search.pages) {
    const label = data.navLabels[page.id];
    if (!label?.toLowerCase().startsWith(rawLower)) continue;
    out.push({
      id: `page-${page.id}`,
      badge: data.search.badges.page,
      title: label,
      sub: copy[page.subKey] ?? '',
      arabic: '',
      href: page.href,
    });
  }

  if (rawLower.length > 2) {
    for (const shortcut of data.search.shortcuts) {
      if (!shortcut.keywords.some((kw) => kw.toLowerCase().includes(rawLower))) continue;
      out.push({
        id: `shortcut-${shortcut.id}`,
        badge: shortcut.badge,
        title: copy[shortcut.titleKey] ?? '',
        sub: copy[shortcut.subKey] ?? '',
        arabic: '',
        href: shortcut.href,
      });
    }
  }
}

export interface LocalResultsInput {
  query: string;
  parsed?: ParsedQuery;
  chapters: readonly SearchChapter[] | null;
  context: SearchContext;
  data: SearchStaticData;
  copy: Readonly<Record<string, string>>;
}

/**
 * Instant, local results for the ⌘K palette and `/search`: empty-query defaults, juz, verse keys,
 * surah numbers, named verse keys ("Al-Baqarah 255"), surahs, story chapters and page jumps.
 */
export function buildLocalResults(input: LocalResultsInput): SearchResultItem[] {
  const { query, chapters, context, data, copy } = input;
  const parsed = input.parsed ?? parseQuery(query);
  const chapterList = chapters ?? [];
  const chaptersByNum = new Map(chapterList.map((c) => [c.number, c]));
  const out: SearchResultItem[] = [];

  if (parsed.kind === 'empty') {
    if (context.ramadanNight !== null) {
      const tonight = juzRow(context.ramadanNight, chaptersByNum, data.search.badges.juzPrefix, copy, true);
      if (tonight) out.push(tonight);
    }
    if (context.lastSession !== null) {
      const cont = surahRow(context.lastSession.surah, chaptersByNum, copy, {
        prefix: copy.continueReadingPrefix ?? '',
        ayah: context.lastSession.ayah,
      });
      if (cont) out.push(cont);
    }
    for (const entry of data.search.defaults) {
      out.push({
        id: `default-${entry.id}`,
        badge: entry.badge,
        title: copy[entry.titleKey] ?? '',
        sub: copy[entry.subKey] ?? '',
        arabic: '',
        href: defaultHref(entry),
      });
    }
    return out;
  }

  if (parsed.kind === 'juz') {
    const row = juzRow(parsed.juz, chaptersByNum, data.search.badges.juzPrefix, copy);
    if (row) out.push(row);
    return out;
  }

  if (parsed.kind === 'verse') {
    const meta = getChapterMeta().find((c) => c.number === parsed.surah);
    const ayah = meta ? clampAyah(parsed.ayah, meta.versesCount) : parsed.ayah;
    const row = surahRow(parsed.surah, chaptersByNum, copy, {
      prefix: fill(copy.ayahPrefix ?? '', { n: ayah }),
      ayah,
    });
    if (row) out.push(row);
    return out;
  }

  if (parsed.kind === 'surah_number') {
    const row = surahRow(parsed.surah, chaptersByNum, copy);
    if (row) out.push(row);
    return out;
  }

  if (parsed.kind === 'named_verse') {
    const matched = matchSurahs(chapterList, parsed.nameQuery, MAX_NAMED_VERSE_MATCHES, data.search.aliases);
    if (matched.length > 0) {
      for (const ch of matched) {
        const ayah = clampAyah(parsed.ayah, ch.versesCount);
        const row = surahRow(ch.number, chaptersByNum, copy, {
          prefix: fill(copy.ayahPrefix ?? '', { n: ayah }),
          ayah,
        });
        if (row) out.push(row);
      }
      return out;
    }
    appendTextMatches(out, parsed.raw, chapterList, chaptersByNum, data, copy);
    return out.slice(0, MAX_LOCAL_RESULTS);
  }

  appendTextMatches(out, parsed.raw, chapterList, chaptersByNum, data, copy);
  return out.slice(0, MAX_LOCAL_RESULTS);
}

/** Turns QF surah navigation hits into surah rows when local matching found none. */
export function buildSurahRows(
  surahNumbers: readonly number[],
  chapters: readonly SearchChapter[] | null,
  copy: Readonly<Record<string, string>>,
): SearchResultItem[] {
  const chaptersByNum = new Map((chapters ?? []).map((c) => [c.number, c]));
  const out: SearchResultItem[] = [];
  for (const n of surahNumbers) {
    const row = surahRow(n, chaptersByNum, copy);
    if (row) out.push(row);
  }
  return out;
}

/** Turns QF word-search ayah matches into rows pointing at `/quran/{s}#ayah-{a}`. */
export function buildWordResults(
  words: readonly WordMatch[],
  chapters: readonly SearchChapter[] | null,
  copy: Readonly<Record<string, string>>,
  limit: number,
): SearchResultItem[] {
  const chaptersByNum = new Map((chapters ?? []).map((c) => [c.number, c]));
  return words.slice(0, limit).map((match) => {
    const chapter = chaptersByNum.get(match.surah);
    return {
      id: `word-${match.key}`,
      badge: match.key,
      title: chapter ? chapter.name : fill(copy.surahTitleFallback ?? '', { n: match.surah }),
      sub: match.text,
      arabic: '',
      href: readerHref(match.surah, match.ayah),
      isQuranText: true,
    };
  });
}
