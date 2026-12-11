import 'server-only';
import type { z } from 'zod';
import { parseVerseKey, SURAH_COUNT } from '../quran/verse-key.ts';
import { isQfAudioUrl, QF_WORD_AUDIO_HOST } from '../security/qf-hosts.ts';
import { htmlToParagraphs, htmlToText, htmlToTranslationSegments } from '../text/html-to-text.ts';
import { QF_CONTENT_PATH, QF_SEARCH_PATH } from './config.ts';
import { QfError } from './errors.ts';
import { qfGet } from './http.ts';
import {
  chapterAudioResponse,
  chapterInfoResponse,
  chapterRecitersResponse,
  chapterResponse,
  chaptersResponse,
  footnoteResponse,
  juzsResponse,
  searchResponse,
  tafsirResponse,
  translationsResponse,
  verseResponse,
  versesResponse,
} from './schemas.ts';
import type {
  Chapter,
  ChapterAudio,
  ChapterInfo,
  Juz,
  Reciter,
  SearchResult,
  Tafsir,
  Translation,
  TranslationPage,
  Verse,
  VersePage,
} from './types.ts';

/** QF's maximum page size; long surahs load in pages this size (D-015). */
const VERSES_PER_PAGE = 50;
const MAX_QUERY_LENGTH = 200;
/**
 * How far QF's verse timings may run past the file's end before they can't belong to it. QF
 * reports durations in whole seconds, so up to a second of overrun is rounding; Ad-Dussary's
 * trimmed `qdc` files overrun by 3–4 s (timings made for the untrimmed copy).
 */
const TIMING_OVERRUN_MS = 1500;

function surahPath(n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > SURAH_COUNT) throw new QfError('bad_request', `surah ${n}`);
  return n;
}

/** Resource ids and page numbers go into URLs, so they must be plain positive integers. */
function positiveInt(n: number, what: string): number {
  if (!Number.isInteger(n) || n < 1) throw new QfError('bad_request', what);
  return n;
}

function toChapter(raw: z.infer<typeof chapterResponse>['chapter']): Chapter {
  return {
    number: raw.id,
    nameSimple: raw.name_simple,
    nameArabic: raw.name_arabic,
    nameTranslated: raw.translated_name.name,
    versesCount: raw.verses_count,
    revelationPlace: raw.revelation_place,
    revelationOrder: raw.revelation_order,
    bismillahPre: raw.bismillah_pre,
    pages: raw.pages,
  };
}

/** Word audio paths are relative; anything that resolves off QF's audio hosts is dropped. */
function absoluteAudio(path: string | null | undefined): string | null {
  if (!path) return null;
  const url = new URL(path, `${QF_WORD_AUDIO_HOST}/`).toString();
  return isQfAudioUrl(url) ? url : null;
}

function toVerse(raw: z.infer<typeof versesResponse>['verses'][number]): Verse {
  // QF sends the verse number as a final "end" word; the reader draws its own ayah mark, so it
  // is dropped here and the verse text is rebuilt from the kept words.
  const words = raw.words
    .filter((word) => word.char_type_name === 'word')
    .map((word) => ({
      position: word.position,
      text: word.text_qpc_hafs,
      translation: word.translation?.text ?? null,
      transliteration: word.transliteration?.text ?? null,
      audioUrl: absoluteAudio(word.audio_url),
    }));
  const rawTranslation = raw.translations.map((t) => t.text).join(' ');
  const segments = rawTranslation.includes('foot_note')
    ? htmlToTranslationSegments(rawTranslation)
    : undefined;
  return {
    key: raw.verse_key,
    number: raw.verse_number,
    text: words.map((word) => word.text).join(' '),
    words,
    translation: raw.translations.map((t) => htmlToText(t.text)).join(' '),
    ...(segments?.some((s) => s.kind === 'footnote') ? { translationSegments: segments } : {}),
    page: raw.page_number,
    juz: raw.juz_number,
    hizb: raw.hizb_number,
    sajdah: raw.sajdah_number != null,
  };
}

export async function getChapters(): Promise<Chapter[]> {
  const data = await qfGet(`${QF_CONTENT_PATH}/chapters`, { language: 'en' }, chaptersResponse);
  return data.chapters.map(toChapter);
}

export async function getChapter(n: number): Promise<Chapter> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/chapters/${surahPath(n)}`,
    { language: 'en' },
    chapterResponse,
  );
  return toChapter(data.chapter);
}

/** The 30 juz, each as surah ranges. QF's list repeats some juz, so they are de-duplicated. */
export async function getJuzs(): Promise<Juz[]> {
  const data = await qfGet(`${QF_CONTENT_PATH}/juzs`, {}, juzsResponse);
  const juzs = new Map<number, Juz>();
  for (const juz of data.juzs) {
    juzs.set(juz.juz_number, {
      number: juz.juz_number,
      ranges: Object.entries(juz.verse_mapping).map(([surah, range]) => {
        const [from, to] = range.split('-').map(Number);
        return { surah: Number(surah), from: from ?? 0, to: to ?? 0 };
      }),
    });
  }
  return [...juzs.values()].sort((a, b) => a.number - b.number);
}

/** QF's own introduction to a surah, as plain paragraphs; null when QF has none. */
export async function getChapterInfo(n: number): Promise<ChapterInfo | null> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/chapters/${surahPath(n)}/info`,
    { language: 'en' },
    chapterInfoResponse,
  );
  const info = data.chapter_info;
  if (!info) return null;
  return {
    chapter: info.chapter_id,
    short: info.short_text ? htmlToText(info.short_text) : null,
    source: info.source ? htmlToText(info.source) : null,
    paragraphs: htmlToParagraphs(info.text),
  };
}

/** One page (up to 50 ayahs) of a surah, word by word, with one translation. */
export async function getVersesPage(
  n: number,
  { page = 1, translationId }: { page?: number; translationId?: number } = {},
): Promise<VersePage> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/verses/by_chapter/${surahPath(n)}`,
    {
      language: 'en',
      words: true,
      word_fields: 'text_qpc_hafs',
      translations: translationId === undefined ? undefined : positiveInt(translationId, 'translation id'),
      per_page: VERSES_PER_PAGE,
      page: positiveInt(page, 'page'),
    },
    versesResponse,
  );
  return {
    verses: data.verses.map(toVerse),
    nextPage: data.pagination.next_page,
    totalVerses: data.pagination.total_records,
  };
}

/**
 * One translation's text for one page (up to 50 ayahs) of a surah, keyed by verse key, without the
 * words: the reader asks for it only when someone picks a translation other than the default (D-086).
 */
export async function getTranslationPage(
  n: number,
  { page, translationId }: { page: number; translationId: number },
): Promise<TranslationPage> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/verses/by_chapter/${surahPath(n)}`,
    {
      language: 'en',
      words: false,
      translations: positiveInt(translationId, 'translation id'),
      per_page: VERSES_PER_PAGE,
      page: positiveInt(page, 'page'),
    },
    versesResponse,
  );
  const texts: Record<string, string> = {};
  for (const verse of data.verses) {
    const own = verse.translations.filter((t) => t.resource_id === translationId);
    if (own.length === 0)
      throw new QfError('parse', `verses/by_chapter/${n}`, undefined, 'translation missing');
    texts[verse.verse_key] = own.map((t) => htmlToText(t.text)).join(' ');
  }
  return { translationId, texts };
}

/**
 * The ayahs of a key like `96:1-5` (or one ayah), word by word, with one translation: the 50-ayah
 * pages of the surah that cover the range, cut down to it. A short page is a QF fault, not a
 * shorter story.
 */
export async function getVerseRange(
  key: string,
  { translationId }: { translationId: number },
): Promise<Verse[]> {
  const range = parseVerseKey(key);
  if (!range) throw new QfError('bad_request', 'verse range: a verse key like 96:1-5');
  const pages = Array.from(
    { length: Math.ceil(range.to / VERSES_PER_PAGE) - Math.ceil(range.from / VERSES_PER_PAGE) + 1 },
    (_, i) => Math.ceil(range.from / VERSES_PER_PAGE) + i,
  );
  const loaded = await Promise.all(pages.map((page) => getVersesPage(range.surah, { page, translationId })));
  const verses = loaded
    .flatMap((page) => page.verses)
    .filter((verse) => verse.number >= range.from && verse.number <= range.to);
  if (verses.length !== range.to - range.from + 1)
    throw new QfError('parse', `verses/by_chapter/${range.surah}`, undefined, 'ayahs missing from the range');
  return verses;
}

/** One ayah, optionally word by word, with one translation. A range key gives its first ayah. */
export async function getVerse(
  verseKey: string,
  {
    translationId,
    attempts,
    words = true,
    signal,
  }: { translationId?: number; attempts?: number; words?: boolean; signal?: AbortSignal } = {},
): Promise<Verse> {
  const range = parseVerseKey(verseKey);
  if (!range) throw new QfError('bad_request', 'verse: a verse key like 68:4');
  const data = await qfGet(
    `${QF_CONTENT_PATH}/verses/by_key/${range.surah}:${range.from}`,
    {
      language: 'en',
      words,
      word_fields: words ? 'text_qpc_hafs' : undefined,
      translations: translationId === undefined ? undefined : positiveInt(translationId, 'translation id'),
    },
    verseResponse,
    { attempts, signal },
  );
  return toVerse(data.verse);
}

/** One ayah with multiple translations from QF, for "Compare translations" (D-139). */
export async function getVerseTranslations(
  verseKey: string,
  translationIds: readonly number[],
): Promise<{ key: string; arabic: string; translations: { id: number; text: string }[] }> {
  const range = parseVerseKey(verseKey);
  if (!range || range.from !== range.to) {
    throw new QfError('bad_request', 'translations: one verse key like 18:10');
  }
  const ids = translationIds.map((id) => positiveInt(id, 'translation id'));
  const data = await qfGet(
    `${QF_CONTENT_PATH}/verses/by_key/${range.surah}:${range.from}`,
    {
      language: 'en',
      words: true,
      word_fields: 'text_qpc_hafs',
      translations: ids.join(','),
    },
    verseResponse,
  );
  const arabic = data.verse.words
    .filter((word) => word.char_type_name === 'word')
    .map((word) => word.text_qpc_hafs)
    .join(' ');
  const byId = new Map<number, string>();
  for (const t of data.verse.translations) {
    const prev = byId.get(t.resource_id);
    const cleaned = htmlToText(t.text);
    byId.set(t.resource_id, prev ? `${prev} ${cleaned}` : cleaned);
  }
  const translations = ids.flatMap((id) => {
    const text = byId.get(id);
    return text ? [{ id, text }] : [];
  });
  return { key: data.verse.verse_key, arabic, translations };
}

/** One translation footnote from QF, sanitised to plain text (D-013, D-140). */
export async function getFootnote(id: number): Promise<{ id: number; text: string }> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/foot_notes/${positiveInt(id, 'footnote id')}`,
    {},
    footnoteResponse,
  );
  return {
    id: data.foot_note.id,
    text: htmlToText(data.foot_note.text),
  };
}

/** A tafsir passage for one ayah, as plain paragraphs (D-013: QF HTML is never rendered). */
export async function getTafsir(verseKey: string, tafsirId: number): Promise<Tafsir> {
  const range = parseVerseKey(verseKey);
  if (!range || range.from !== range.to) throw new QfError('bad_request', 'tafsir: one verse key like 68:4');
  const key = `${range.surah}:${range.from}`;
  const data = await qfGet(
    `${QF_CONTENT_PATH}/tafsirs/${positiveInt(tafsirId, 'tafsir id')}/by_ayah/${key}`,
    {},
    tafsirResponse,
  );
  return {
    resourceName: data.tafsir.resource_name,
    verseKeys: Object.keys(data.tafsir.verses),
    paragraphs: htmlToParagraphs(data.tafsir.text),
  };
}

export async function getTranslations(language = 'en'): Promise<Translation[]> {
  const data = await qfGet(`${QF_CONTENT_PATH}/resources/translations`, { language }, translationsResponse);
  return data.translations.map((t) => ({
    id: t.id,
    name: t.name,
    author: t.author_name ?? null,
    language: t.language_name,
  }));
}

/** Reciters with whole-surah audio (chapter-reciter ids, not the ayah-by-ayah recitation ids). */
export async function getChapterReciters(): Promise<Reciter[]> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/resources/chapter_reciters`,
    { language: 'en' },
    chapterRecitersResponse,
  );
  return data.reciters.map((r) => ({
    id: r.id,
    name: r.translated_name?.name ?? r.name,
    style: r.style?.name ?? null,
  }));
}

/** A whole-surah recording with verse and (when QF has them) word timings. */
export async function getChapterAudio(reciterId: number, n: number): Promise<ChapterAudio> {
  const data = await qfGet(
    `${QF_CONTENT_PATH}/chapter_recitations/${positiveInt(reciterId, 'reciter id')}/${surahPath(n)}`,
    { segments: true },
    chapterAudioResponse,
  );
  const file = data.audio_file;
  // The CSP only lets the browser play QF's audio hosts; fail here, not silently in the player.
  if (!isQfAudioUrl(file.audio_url))
    throw new QfError('parse', 'chapter audio', undefined, 'unknown audio host');
  const verses = file.timestamps.map((t) => ({
    key: t.verse_key,
    fromMs: t.timestamp_from,
    toMs: t.timestamp_to,
    words: (t.segments ?? []).flatMap((segment) => {
      const [position, fromMs, toMs] = segment;
      return position !== undefined && fromMs !== undefined && toMs !== undefined
        ? [{ position, fromMs, toMs }]
        : [];
    }),
  }));
  const last = verses.at(-1);
  return {
    url: file.audio_url,
    durationMs: file.duration ?? last?.toMs ?? 0,
    verses,
    hasWordTimings: verses.length > 0 && verses.every((v) => v.words.length > 0),
    timingsMatchFile:
      file.duration == null || last === undefined || last.toMs - file.duration <= TIMING_OVERRUN_MS,
  };
}

/**
 * QF Search API (a separate API from Content; needs the `search` scope). QF splits matches into
 * "navigation" and "verses" lists that overlap; we return one list, deduplicated by key.
 */
export async function search(
  query: string,
  { translationId, signal }: { translationId?: number; signal?: AbortSignal } = {},
): Promise<SearchResult[]> {
  const q = query.trim();
  if (q.length === 0 || q.length > MAX_QUERY_LENGTH) throw new QfError('bad_request', 'search: query length');
  const data = await qfGet(
    `${QF_SEARCH_PATH}/search`,
    { mode: 'quick', query: q, get_text: 1, highlight: 1, translation_ids: translationId },
    searchResponse,
    { signal },
  );
  const results = new Map<string, SearchResult>();
  for (const item of [...data.result.navigation, ...data.result.verses]) {
    if (results.has(item.key)) continue;
    results.set(item.key, {
      key: item.key,
      type: item.result_type,
      text: item.name ? htmlToText(item.name) : null,
      arabic: item.arabic ? htmlToText(item.arabic) : null,
      isTransliteration: item.isTransliteration ?? false,
    });
  }
  return [...results.values()];
}

/**
 * One page (1..604) of the 15-line KFGQPC Hafs Madani mushaf (QF `mushaf=2`, D-114),
 * returning raw verses with word `line_number` and `char_type_name` (word + end markers).
 */
export async function getMushafPage(page: number) {
  const p = positiveInt(page, 'mushaf page');
  if (p > 604) throw new QfError('bad_request', `mushaf page out of range: ${p}`);
  const data = await qfGet(
    `${QF_CONTENT_PATH}/verses/by_page/${p}`,
    {
      words: true,
      word_fields: 'text_qpc_hafs,line_number,page_number',
      mushaf: 2,
      per_page: 50,
    },
    versesResponse,
  );
  return data.verses.map((v) => {
    const [surahStr] = v.verse_key.split(':');
    return {
      key: v.verse_key,
      surah: Number(surahStr) || 1,
      ayah: v.verse_number,
      juz: v.juz_number,
      words: v.words
        .filter((w) => (w.char_type_name === 'word' || w.char_type_name === 'end') && w.line_number != null)
        .map((w) => ({
          position: w.position,
          charType: (w.char_type_name === 'end' ? 'end' : 'word') as 'word' | 'end',
          text: w.text_qpc_hafs,
          lineNumber: w.line_number ?? 1,
        })),
    };
  });
}
