// Live check of the Quran Foundation client: `pnpm qf:smoke`. Prints counts, ids and statuses
// only, never Quran text, tokens or response bodies. Needs QF_CLIENT_ID/QF_CLIENT_SECRET in
// .dev.vars. Run with `--conditions=react-server` so lib/qf's `server-only` guard is a no-op.
//   --record  also rewrites lib/qf/__fixtures__/ from live responses, with Quran text redacted
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import juzNames from '../content/juz.json' with { type: 'json' };
import site from '../content/site.json' with { type: 'json' };
import {
  getChapter,
  getChapterAudio,
  getChapterReciters,
  getTafsir,
  getTranslationPage,
  getTranslations,
  getVerse,
  getVersesPage,
  search,
} from '../lib/qf/content.ts';
import { setQfCredentials } from '../lib/qf/env.ts';
import { QfError } from '../lib/qf/errors.ts';
import { qfGet } from '../lib/qf/http.ts';
import { juzNameFromWords } from '../lib/quran/index-data.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
process.loadEnvFile(join(root, '.dev.vars'));
const { QF_CLIENT_ID: clientId, QF_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET must be in .dev.vars');
setQfCredentials({ clientId, clientSecret });

const SURAH = 68;
const FIXTURE_RECITER = 174;
/** An offered translation other than the default, for the translation route's fixture (D-086). */
const FIXTURE_TRANSLATION = 85;
const { translationId, tafsirId, defaultReciterId } = site.quran;
let failed = false;

async function step(label: string, run: () => Promise<string>): Promise<void> {
  try {
    console.log(`✓ ${label}: ${await run()}`);
  } catch (error) {
    failed = true;
    console.log(
      `✗ ${label}: ${error instanceof QfError ? `${error.kind} ${error.status ?? ''}`.trim() : String(error)}`,
    );
  }
}

await step(`chapter ${SURAH}`, async () => {
  const chapter = await getChapter(SURAH);
  return `${chapter.versesCount} ayahs, pages ${chapter.pages.join('–')}, ${chapter.revelationPlace}`;
});

await step(`verses ${SURAH} (words + translation ${translationId})`, async () => {
  let page: number | null = 1;
  let pages = 0;
  let verses = 0;
  let words = 0;
  let translated = 0;
  while (page !== null) {
    const result = await getVersesPage(SURAH, { page, translationId });
    pages++;
    verses += result.verses.length;
    words += result.verses.reduce((sum, verse) => sum + verse.words.length, 0);
    translated += result.verses.filter((verse) => verse.translation.length > 0).length;
    page = result.nextPage;
  }
  return `${verses} verses in ${pages} pages, ${words} words, ${translated} translated`;
});

await step('verse 96:1 by key', async () => {
  const verse = await getVerse('96:1', { translationId });
  return `${verse.key}, ${verse.words.length} words, translated: ${verse.translation.length > 0}`;
});

await step('juz names (30 verses by key)', async () => {
  const resolved: string[] = [];
  for (const entry of juzNames) {
    const verse = await getVerse(entry.nameFrom);
    const name = juzNameFromWords(verse.words, entry);
    if (name === null) throw new Error(`juz ${entry.juz}: word ${entry.word} missing in ${entry.nameFrom}`);
    resolved.push(name);
  }
  return `${resolved.length} resolved: ${resolved.join(' ')}`;
});

await step(`audio ${SURAH}, reciter ${defaultReciterId}`, async () => {
  const audio = await getChapterAudio(defaultReciterId, SURAH);
  const timed = audio.verses.filter((verse) => verse.words.length > 0).length;
  return `${new URL(audio.url).host}, ${Math.round(audio.durationMs / 1000)}s, ${audio.verses.length} verses, ${timed} with word timings`;
});

await step('reciters with word timings (checked on surah 1)', async () => {
  const reciters = await getChapterReciters();
  const withTimings: string[] = [];
  for (const reciter of reciters) {
    const audio = await getChapterAudio(reciter.id, 1).catch(() => undefined);
    if (audio?.hasWordTimings) withTimings.push(`${reciter.id} ${reciter.name}`);
  }
  return `${withTimings.length} of ${reciters.length}: ${withTimings.join(' · ')}`;
});

// Timings made for a different cut of a recording than the file QF serves (Ad-Dussary's trimmed
// `qdc` files) make every highlight lag. Reported, not failed: it is QF's data, flagged by
// lib/qf as `timingsMatchFile: false`.
const TIMING_SURAHS = [1, 2, 68];
await step(`timings that fit their audio file (surahs ${TIMING_SURAHS.join(', ')})`, async () => {
  const reciters = await getChapterReciters();
  const mismatched: string[] = [];
  for (const reciter of reciters) {
    for (const surah of TIMING_SURAHS) {
      const audio = await getChapterAudio(reciter.id, surah).catch(() => undefined);
      if (audio && !audio.timingsMatchFile) {
        const overrun = (audio.verses.at(-1)?.toMs ?? 0) - audio.durationMs;
        mismatched.push(`${reciter.id} ${reciter.name} ${surah} (+${overrun} ms)`);
      }
    }
  }
  return mismatched.length === 0
    ? `all ${reciters.length} reciters fit`
    : `⚠ ${mismatched.length} mismatched: ${mismatched.join(' · ')}`;
});

await step('translation ids', async () => {
  const saheeh = (await getTranslations()).find((t) => /saheeh/i.test(t.name));
  return `Saheeh International = ${saheeh?.id ?? 'not found'} (site.json uses ${translationId})`;
});

await step('offered translations (D-086)', async () => {
  const live = new Set((await getTranslations()).map((t) => t.id));
  const missing = site.quran.translations.filter((t) => !live.has(t.id)).map((t) => t.id);
  if (missing.length > 0) throw new Error(`not available to this key: ${missing.join(', ')}`);
  const page = await getTranslationPage(SURAH, { page: 1, translationId: FIXTURE_TRANSLATION });
  return `${site.quran.translations.length} offered, all live; ${Object.keys(page.texts).length} ayahs of ${FIXTURE_TRANSLATION} on page 1`;
});

await step(`tafsir ${tafsirId} for ${SURAH}:4`, async () => {
  const tafsir = await getTafsir(`${SURAH}:4`, tafsirId);
  return `${tafsir.paragraphs.length} paragraphs covering ${tafsir.verseKeys.length} ayahs`;
});

await step('search', async () => {
  const results = await search('mercy', { translationId });
  return `${results.length} results, ${results.filter((r) => r.text).length} with text`;
});

await step('QuranReflect reflections for 68:4', async () => {
  const feed = await qfGet(
    '/quran-reflect/v1/posts/feed',
    {
      'filter[references][0][chapterId]': SURAH,
      'filter[references][0][from]': 4,
      'filter[references][0][to]': 4,
      'filter[postTypeIds]': 1,
      limit: 5,
    },
    z.object({ total: z.number() }),
  );
  return `readable, ${feed.total} posts`;
});

const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const TEXT_KEYS = new Set([
  'text',
  'text_uthmani',
  'text_qpc_hafs',
  'text_imlaei',
  'text_indopak',
  'short_text',
  'highlighted',
]);
/** Search results carry translation text in `name`; reciter and chapter names elsewhere are fine to keep. */
const SEARCH_TEXT_KEYS = new Set(['name', 'arabic']);
/** Stands in for QF HTML so html-to-text still gets tags, entities and footnotes to strip. */
const SAMPLE_HTML =
  '<h2 class="title">Heading</h2><p>First &amp; second<sup foot_note="1">1</sup> line.</p><p>Last.</p>';

/** We never store Quran text (CLAUDE.md rule 2): every text field becomes a placeholder. */
function redact(value: unknown, keys = TEXT_KEYS, key = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => redact(item, keys, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redact(v, keys, k)]));
  }
  if (typeof value !== 'string') return value;
  if (keys.has(key)) return /<\w/.test(value) ? SAMPLE_HTML : `[${key}]`;
  if (ARABIC.test(value)) return '[arabic]';
  return value;
}

async function record(): Promise<void> {
  const dir = join(root, 'lib/qf/__fixtures__');
  mkdirSync(dir, { recursive: true });
  const raw = (path: string, query: Record<string, string | number | boolean> = {}) =>
    qfGet(path, query, z.unknown()) as Promise<Record<string, unknown>>;
  const save = (name: string, data: unknown, keys = TEXT_KEYS) =>
    writeFileSync(join(dir, `${name}.json`), `${JSON.stringify(redact(data, keys), null, 2)}\n`);
  const v4 = '/content/api/v4';
  const words = {
    words: true,
    translations: translationId,
    word_fields: 'text_qpc_hafs',
  };

  save('chapter-68', await raw(`${v4}/chapters/${SURAH}`));
  save('chapter-info-68', await raw(`${v4}/chapters/${SURAH}/info`, { language: 'en' }));
  for (const page of [1, 2]) {
    const data = await raw(`${v4}/verses/by_chapter/${SURAH}`, { ...words, per_page: 50, page });
    save(`verses-68-p${page}`, { ...data, verses: (data.verses as unknown[]).slice(0, 2) });
  }
  save('verse-96-1', await raw(`${v4}/verses/by_key/96:1`, words));
  const other = await raw(`${v4}/verses/by_chapter/${SURAH}`, {
    words: false,
    translations: FIXTURE_TRANSLATION,
    per_page: 50,
    page: 1,
  });
  save(`translation-${FIXTURE_TRANSLATION}-68-p1`, {
    ...other,
    verses: (other.verses as unknown[]).slice(0, 2),
  });
  save('tafsir-169-68-4', await raw(`${v4}/tafsirs/${tafsirId}/by_ayah/${SURAH}:4`));
  const translations = await raw(`${v4}/resources/translations`, { language: 'en' });
  save('translations', { translations: (translations.translations as unknown[]).slice(0, 5) });
  save('chapter-reciters', await raw(`${v4}/resources/chapter_reciters`, { language: 'en' }));
  // The fixture stays Ad-Dussary's: its trimmed file is the timing-mismatch case the tests use (D-033).
  const audio = await raw(`${v4}/chapter_recitations/${FIXTURE_RECITER}/${SURAH}`, { segments: true });
  const file = audio.audio_file as Record<string, unknown>;
  save('audio-174-68', { audio_file: { ...file, timestamps: (file.timestamps as unknown[]).slice(0, 3) } });
  const found = await raw('/search/api/v1/search', {
    mode: 'quick',
    query: 'mercy',
    get_text: 1,
    highlight: 1,
    translation_ids: translationId,
  });
  const result = found.result as Record<string, unknown[]>;
  save(
    'search-mercy',
    { ...found, result: { navigation: result.navigation?.slice(0, 3), verses: result.verses?.slice(0, 2) } },
    new Set([...TEXT_KEYS, ...SEARCH_TEXT_KEYS]),
  );
  console.log(`recorded fixtures in ${dir}`);
}

if (process.argv.includes('--record')) await record();
process.exitCode = failed ? 1 : 0;
