import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Fixtures are recorded from the live API by `pnpm qf:smoke --record`, with Quran text redacted
// (we never store it), so these tests check the mapping, not the words.
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}.json`, import.meta.url), 'utf8'));

const routes: Array<[RegExp, () => unknown]> = [
  [/\/chapters\/68\/info$/, () => fixture('chapter-info-68')],
  [/\/chapters\/68$/, () => fixture('chapter-68')],
  [/\/chapters$/, () => ({})],
  [/\/juzs$/, () => ({})],
  [/\/verses\/by_chapter\/68$/, () => fixture('verses-68-p1')],
  [/\/verses\/by_key\/96:1$/, () => fixture('verse-96-1')],
  [/\/tafsirs\/169\/by_ayah\/68:4$/, () => fixture('tafsir-169-68-4')],
  [/\/resources\/chapter_reciters$/, () => fixture('chapter-reciters')],
  [/\/chapter_recitations\/174\/68$/, () => fixture('audio-174-68')],
  [/\/search\/api\/v1\/search$/, () => fixture('search-mercy')],
  [/\/resources\/translations$/, () => fixture('translations')],
];

// A full page of 50 ayahs, cloned from one recorded verse, for the surahs we have no fixture of.
function fullPage(surah: string, url: URL): unknown {
  const first = Number(url.searchParams.get('page') ?? 1) * 50 - 49;
  const template = (fixture('verses-68-p1') as { verses: Record<string, unknown>[] }).verses[0];
  return {
    verses: Array.from({ length: 50 }, (_, i) => ({
      ...template,
      verse_number: first + i,
      verse_key: `${surah}:${first + i}`,
    })),
    pagination: { per_page: 50, current_page: 1, next_page: null, total_pages: 99, total_records: 4950 },
  };
}

const requested: URL[] = [];
let override: unknown;

const fetchMock = vi.fn<typeof fetch>(async (input) => {
  const url = new URL(String(input));
  if (url.hostname.startsWith('oauth2.')) {
    return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }));
  }
  requested.push(url);
  const chapter = /\/verses\/by_chapter\/(\d+)$/.exec(url.pathname);
  if (chapter && chapter[1] !== '68')
    return new Response(JSON.stringify(override ?? fullPage(chapter[1] ?? '', url)));
  if (url.pathname.endsWith('/verses/by_chapter/68') && url.searchParams.get('page') === '2') {
    return new Response(JSON.stringify(fixture('verses-68-p2')));
  }
  const route = routes.find(([pattern]) => pattern.test(url.pathname));
  if (!route) return new Response('{}', { status: 404 });
  return new Response(JSON.stringify(override ?? route[1]()));
});

async function load() {
  vi.resetModules();
  const env = await import('./env.ts');
  env.setQfCredentials({ clientId: 'client', clientSecret: 'secret' });
  return import('./content.ts');
}

beforeEach(() => {
  requested.length = 0;
  override = undefined;
  vi.stubGlobal('fetch', fetchMock);
});

describe('content getters', () => {
  it('maps a chapter into our shape', async () => {
    const { getChapter } = await load();
    const chapter = await getChapter(68);
    expect(chapter).toMatchObject({ number: 68, revelationPlace: 'makkah', bismillahPre: true });
    expect(chapter.pages).toHaveLength(2);
    expect(chapter.versesCount).toBeGreaterThan(0);
  });

  it('rejects a surah number outside 1–114 without calling QF', async () => {
    const { getChapter } = await load();
    await expect(getChapter(115)).rejects.toMatchObject({ kind: 'bad_request' });
    expect(requested).toHaveLength(0);
  });

  it('loads verses 50 at a time, word by word, with one translation', async () => {
    const { getVersesPage } = await load();
    const page = await getVersesPage(68, { translationId: 20 });
    const params = requested[0]?.searchParams;
    expect(params?.get('per_page')).toBe('50');
    expect(params?.get('words')).toBe('true');
    expect(params?.get('translations')).toBe('20');
    expect(page.nextPage).toBe(2);
    expect(page.totalVerses).toBeGreaterThan(page.verses.length);

    const verse = page.verses[0];
    expect(verse?.key).toBe('68:1');
    expect(verse?.words.length).toBeGreaterThan(0);
    for (const word of verse?.words ?? []) {
      expect(word.audioUrl).toMatch(/^https:\/\/audio\.qurancdn\.com\/wbw\//);
    }
    expect(verse?.translation).not.toMatch(/[<>]/);
  });

  it('loads one translation page as plain text by verse key, without words', async () => {
    override = fixture('translation-85-68-p1');
    const { getTranslationPage } = await load();
    const page = await getTranslationPage(68, { page: 1, translationId: 85 });
    const params = requested[0]?.searchParams;
    expect(params?.get('words')).toBe('false');
    expect(params?.get('translations')).toBe('85');
    expect(params?.get('page')).toBe('1');
    expect(page.translationId).toBe(85);
    expect(Object.keys(page.texts)).toEqual(['68:1', '68:2']);
    for (const text of Object.values(page.texts)) {
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/[<>]/);
    }
  });

  it('fails a translation page that comes back in another translation', async () => {
    override = fixture('translation-85-68-p1');
    const { getTranslationPage } = await load();
    await expect(getTranslationPage(68, { page: 1, translationId: 19 })).rejects.toMatchObject({
      kind: 'parse',
    });
  });

  it('leaves out the ayah-end marker and reports the last page', async () => {
    const { getVersesPage } = await load();
    const page = await getVersesPage(68, { page: 2 });
    expect(page.nextPage).toBeNull();
    const raw = fixture('verses-68-p2') as { verses: { words: unknown[] }[] };
    expect(page.verses[0]?.words.length).toBe((raw.verses[0]?.words.length ?? 0) - 1);
  });

  it('asks for the QPC Hafs script on every word and no verse-level text', async () => {
    const { getVersesPage, getVerse } = await load();
    await getVersesPage(68);
    await getVerse('96:1');
    for (const url of requested) {
      expect(url.searchParams.get('word_fields')).toBe('text_qpc_hafs');
      expect(url.searchParams.has('fields')).toBe(false);
    }
  });

  it('keeps the verse-end word out of both words and the joined verse text', async () => {
    const raw = fixture('verses-68-p1') as {
      verses: { words: { char_type_name: string; text_qpc_hafs: string }[] }[];
    };
    const ends = raw.verses.map((verse) => verse.words.filter((w) => w.char_type_name === 'end'));
    expect(ends.every((e) => e.length === 1)).toBe(true);
    for (const verse of raw.verses) {
      verse.words.forEach((w, i) => {
        w.text_qpc_hafs = w.char_type_name === 'end' ? 'VERSE-END' : `w${i + 1}`;
      });
    }
    override = raw;
    const { getVersesPage } = await load();
    const { verses } = await getVersesPage(68);
    for (const verse of verses) {
      expect(verse.words.map((w) => w.text)).not.toContain('VERSE-END');
      expect(verse.text).not.toContain('VERSE-END');
      expect(verse.text).toBe(verse.words.map((w) => w.text).join(' '));
    }
    expect(verses[0]?.words[0]?.text).toBe('w1');
  });

  it('turns tafsir HTML into plain paragraphs and lists the ayahs it covers', async () => {
    const { getTafsir } = await load();
    const tafsir = await getTafsir('68:4', 169);
    expect(tafsir.paragraphs).toEqual(['Heading', 'First & second line.', 'Last.']);
    expect(tafsir.verseKeys).toContain('68:4');
  });

  it('asks tafsir for exactly one verse', async () => {
    const { getTafsir } = await load();
    await expect(getTafsir('68:1-3', 169)).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getTafsir('nope', 169)).rejects.toMatchObject({ kind: 'bad_request' });
    expect(requested).toHaveLength(0);
  });

  it('reads chapter info as plain paragraphs', async () => {
    const { getChapterInfo } = await load();
    const info = await getChapterInfo(68);
    expect(info?.paragraphs).toEqual(['Heading', 'First & second line.', 'Last.']);
    override = { chapter_info: null };
    expect(await getChapterInfo(68)).toBeNull();
  });

  it('maps chapter audio with word timings', async () => {
    const { getChapterAudio } = await load();
    const audio = await getChapterAudio(174, 68);
    expect(requested[0]?.searchParams.get('segments')).toBe('true');
    expect(audio.url).toMatch(/^https:\/\//);
    expect(audio.hasWordTimings).toBe(true);
    const words = audio.verses[0]?.words ?? [];
    expect(words[0]?.position).toBe(1);
    expect(words[0]?.fromMs).toBeLessThan(words[0]?.toMs ?? 0);
  });

  it('says so when a recitation has no word timings', async () => {
    const raw = fixture('audio-174-68') as { audio_file: { timestamps: { segments: unknown }[] } };
    for (const timestamp of raw.audio_file.timestamps) timestamp.segments = [];
    override = raw;
    const { getChapterAudio } = await load();
    const audio = await getChapterAudio(174, 68);
    expect(audio.hasWordTimings).toBe(false);
    expect(audio.verses.length).toBeGreaterThan(0);
  });

  it('flags timings that run past the end of the audio file', async () => {
    // Ad-Dussary 68 as QF serves it: a 337,000 ms file with timings that end at 340,690 ms,
    // made for an untrimmed copy of the recording.
    type Raw = { audio_file: { duration: number; timestamps: { timestamp_to: number }[] } };
    const raw = fixture('audio-174-68') as Raw;
    const last = raw.audio_file.timestamps.at(-1);
    if (!last) throw new Error('fixture has no timestamps');
    raw.audio_file.duration = 337_000;
    last.timestamp_to = 340_690;
    override = raw;
    const { getChapterAudio } = await load();
    expect((await getChapterAudio(174, 68)).timingsMatchFile).toBe(false);
  });

  it('accepts timings that end within 1.5 s of the file, as QF rounds durations to seconds', async () => {
    type Raw = { audio_file: { duration: number; timestamps: { timestamp_to: number }[] } };
    const raw = fixture('audio-174-68') as Raw;
    const last = raw.audio_file.timestamps.at(-1);
    if (!last) throw new Error('fixture has no timestamps');
    raw.audio_file.duration = 47_000;
    last.timestamp_to = 47_970;
    override = raw;
    const { getChapterAudio } = await load();
    expect((await getChapterAudio(174, 68)).timingsMatchFile).toBe(true);
  });

  it('lists chapter reciters', async () => {
    const { getChapterReciters } = await load();
    const reciters = await getChapterReciters();
    expect(reciters.length).toBeGreaterThan(0);
    expect(reciters.every((r) => Number.isInteger(r.id) && r.name.length > 0)).toBe(true);
  });

  it('merges search results by key and strips highlight markup', async () => {
    const { search } = await load();
    const results = await search('  mercy  ', { translationId: 20 });
    expect(requested[0]?.searchParams.get('query')).toBe('mercy');
    expect(new Set(results.map((r) => r.key)).size).toBe(results.length);
    expect(results.every((r) => !/[<>]/.test(r.text ?? ''))).toBe(true);
    await expect(search('   ')).rejects.toMatchObject({ kind: 'bad_request' });
  });

  it('drops a search result that appears in both QF lists', async () => {
    const item = (key: string) => ({ key, result_type: 'ayah', name: '<em>x</em> y', arabic: null });
    override = { result: { navigation: [item('1:1'), item('2:3')], verses: [item('2:3'), item('3:4')] } };
    const { search } = await load();
    const results = await search('x');
    expect(results.map((r) => r.key)).toEqual(['1:1', '2:3', '3:4']);
    expect(results[0]?.text).toBe('x y');
  });

  it('strips highlight tags, footnote markers and HTML entities from search results', async () => {
    override = {
      result: {
        navigation: [],
        verses: [
          {
            key: '2:255',
            result_type: 'ayah',
            name: 'He is <em class="hlt">Merciful</em> &amp; &quot;Forgiving&quot;&#39;s<sup foot_note="1">1</sup> grace.',
            arabic: '<span>اللَّهُ</span>',
          },
        ],
      },
    };
    const { search } = await load();
    const results = await search('merciful');
    expect(results).toEqual([
      {
        key: '2:255',
        type: 'ayah',
        text: 'He is Merciful & "Forgiving"\'s grace.',
        arabic: 'اللَّهُ',
        isTransliteration: false,
      },
    ]);
  });

  it('fetches a translation-only verse when words: false and parses without a words array', async () => {
    const raw = fixture('verse-96-1') as { verse: Record<string, unknown> };
    const { words: _dropped, ...withoutWords } = raw.verse;
    override = { verse: withoutWords };
    const { getVerse } = await load();
    const verse = await getVerse('96:1', { translationId: 20, words: false });
    expect(requested[0]?.searchParams.get('words')).toBe('false');
    expect(requested[0]?.searchParams.get('word_fields')).toBeNull();
    expect(verse.words).toEqual([]);
    expect(verse.translation).toBeTruthy();
  });

  it('refuses chapter audio from a host the CSP does not allow', async () => {
    const raw = fixture('audio-174-68') as { audio_file: { audio_url: string } };
    raw.audio_file.audio_url = 'https://elsewhere.test/68.mp3';
    override = raw;
    const { getChapterAudio } = await load();
    await expect(getChapterAudio(174, 68)).rejects.toMatchObject({ kind: 'parse' });
  });

  it('drops word audio that resolves off QF hosts', async () => {
    const raw = fixture('verses-68-p1') as { verses: { words: { audio_url: string }[] }[] };
    const first = raw.verses[0]?.words[0];
    if (first) first.audio_url = '//elsewhere.test/a.mp3';
    override = raw;
    const { getVersesPage } = await load();
    const page = await getVersesPage(68);
    expect(page.verses[0]?.words[0]?.audioUrl).toBeNull();
  });

  it('rejects ids and pages that are not positive integers, without calling QF', async () => {
    const { getChapterAudio, getTafsir, getVersesPage } = await load();
    await expect(getChapterAudio(1.5, 68)).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getTafsir('68:4', Number.NaN)).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getVersesPage(68, { page: 0 })).rejects.toMatchObject({ kind: 'bad_request' });
    expect(requested).toHaveLength(0);
  });

  it('lists translations', async () => {
    const { getTranslations } = await load();
    const translations = await getTranslations();
    expect(translations.length).toBeGreaterThan(0);
    expect(translations.every((t) => Number.isInteger(t.id) && t.language.length > 0)).toBe(true);
  });

  it('lists all 114 chapters', async () => {
    const one = (fixture('chapter-68') as { chapter: Record<string, unknown> }).chapter;
    override = {
      chapters: Array.from({ length: 114 }, (_, i) => ({ ...one, id: i + 1, revelation_order: i + 1 })),
    };
    const { getChapters } = await load();
    const chapters = await getChapters();
    expect(chapters.map((c) => c.number)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1));
  });

  it('reads juz as surah ranges, once each, in order', async () => {
    override = {
      juzs: [
        { juz_number: 2, verse_mapping: { '2': '142-252' } },
        { juz_number: 1, verse_mapping: { '1': '1-7', '2': '1-141' } },
        { juz_number: 2, verse_mapping: { '2': '142-252' } },
      ],
    };
    const { getJuzs } = await load();
    expect(await getJuzs()).toEqual([
      {
        number: 1,
        ranges: [
          { surah: 1, from: 1, to: 7 },
          { surah: 2, from: 1, to: 141 },
        ],
      },
      { number: 2, ranges: [{ surah: 2, from: 142, to: 252 }] },
    ]);
  });

  it('loads one ayah by key, taking the first ayah of a range', async () => {
    const { getVerse } = await load();
    const verse = await getVerse('96:1-5', { translationId: 20 });
    expect(requested[0]?.pathname).toMatch(/\/verses\/by_key\/96:1$/);
    expect(verse.key).toBe('96:1');
    expect(verse.words.length).toBeGreaterThan(0);
    await expect(getVerse('nope')).rejects.toMatchObject({ kind: 'bad_request' });
  });
});

describe('getVerseRange', () => {
  it('asks for the page an ayah is on and returns just that ayah', async () => {
    const { getVerseRange } = await load();
    const verses = await getVerseRange('2:183', { translationId: 20 });
    expect(verses.map((v) => v.key)).toEqual(['2:183']);
    expect(requested).toHaveLength(1);
    expect(requested[0]?.pathname).toMatch(/\/verses\/by_chapter\/2$/);
    expect(requested[0]?.searchParams.get('page')).toBe('4');
    expect(requested[0]?.searchParams.get('translations')).toBe('20');
  });

  it('returns every ayah of a range', async () => {
    const { getVerseRange } = await load();
    const verses = await getVerseRange('96:1-5', { translationId: 20 });
    expect(verses.map((v) => v.number)).toEqual([1, 2, 3, 4, 5]);
  });

  it('reads each page a range crosses', async () => {
    const { getVerseRange } = await load();
    const verses = await getVerseRange('2:49-52', { translationId: 20 });
    expect(verses.map((v) => v.number)).toEqual([49, 50, 51, 52]);
    expect(requested.map((u) => u.searchParams.get('page'))).toEqual(['1', '2']);
  });

  it('rejects a key that is not a verse key', async () => {
    const { getVerseRange } = await load();
    await expect(getVerseRange('abc', { translationId: 20 })).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getVerseRange('2:0', { translationId: 20 })).rejects.toMatchObject({ kind: 'bad_request' });
  });

  it('throws when QF leaves an ayah of the range out', async () => {
    const { getVerseRange } = await load();
    override = {
      verses: [],
      pagination: { per_page: 50, current_page: 1, next_page: null, total_pages: 1, total_records: 0 },
    };
    await expect(getVerseRange('96:1-5', { translationId: 20 })).rejects.toMatchObject({ kind: 'parse' });
  });
});
