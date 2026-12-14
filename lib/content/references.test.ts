import { describe, expect, it } from 'vitest';
import { type CheckOptions, type ContentBundle, checkReferences } from './references.ts';
import type { Landing, SurahStory } from './schemas.ts';

const moment: SurahStory['moment'] = {
  place: 'Makkah',
  year: '610',
  stage: 's',
  happening: 'h',
  known: true,
  highlight: '96:1',
  listen: ['l'],
  prompt: 'p',
};

const landing = (): Landing => ({
  links: { openApp: '/today', beginReading: '/quran', walkYears: '/journey', signIn: '/api/auth/login' },
  hero: { still: 'scene.a', word: 'scene.a', bismillah: 'scene.a' },
  story: { surah: 96, title: 't · {year}', image: 'scene.a' },
  reader: { verse: '96:1' },
  feelings: ['sad'],
  wrapped: Array.from({ length: 3 }, () => ({ value: '1', line: 'stat', image: 'scene.a' })),
  everyDay: { surah: 93, minutes: 3 },
  ramadan: { nights: 30, tonight: 12 },
  film: { youtubeId: 'xfkgbvakxOs', poster: 'scene.a' },
  iphone: { image: 'scene.a' },
  footer: { painting: 'scene.a', word: 'scene.a' },
});

const surah = (n: number, patch: Partial<SurahStory> = {}): SurahStory => ({
  number: n,
  status: 'draft',
  line: 'A line.',
  chapter: 1,
  image: 'scene.a',
  behind: [],
  ...patch,
});

function bundle(patch: Partial<ContentBundle> = {}): ContentBundle {
  return {
    site: {
      name: 'n',
      tagline: 't',
      description: 'd',
      url: 'https://x.test',
      emailFrom: 'a@x.test',
      welcomeAyah: '1:1',
      quranFoundationUrl: 'https://qf.test/',
      nav: [{ id: 'quran', href: '/quran', icon: 'quran' }],
      search: { href: '/search' },
      footerGroups: [{ id: 'about', links: [{ id: 'privacy', href: '/privacy' }] }],
      heroes: {
        footer: 'scene.a',
        quran: 'scene.a',
        feelings: 'scene.a',
        duas: 'scene.a',
        duasCalligraphy: 'scene.a',
        theyAsk: 'scene.a',
        profile: 'scene.a',
      },
      signIn: false,
      quran: {
        translationId: 1,
        reciteWaitAyahs: ['1:1'],
        mushafBackdrops: [{ id: 'day', image: 'scene.a' }],
        ambientDayScenes: { dawn: 'day', day: 'day', sunset: 'day', night: 'day' },
        translations: [{ id: 1, name: 'T' }],
        compareTranslations: [1],
        tafsirId: 1,
        defaultReciterId: 1,
        hiddenReciters: [],
        calmReciters: [],
        quranComVerseUrl: 'https://example.com/{surah}/{ayah}',
      },
    },
    copy: {
      nav: { quran: 'Quran' },
      footer: { about: 'About', privacy: 'Privacy' },
      landing: { stat: 'Stat' },
      today: { hello: 'Hello' },
      search: { storyTitle: 'Story', storySub: 'Sub', pageSub: 'Page' },
    },
    images: { 'scene.a': { src: '/images/a.webp', width: 1, height: 1, alt: 'A' } },
    media: { 'video.a': { src: '/video/a.mp4', type: 'video/mp4', width: 1, height: 1, note: 'n' } },
    landing: landing(),
    revelationOrder: Array.from({ length: 114 }, (_, i) => i + 1),
    juzNames: [{ juz: 1, nameFrom: '1:1', word: 1, transliteration: 't' }],
    surahs: new Map(
      Array.from({ length: 114 }, (_, i) => [
        i + 1,
        i + 1 === 96 ? surah(96, { moment, short: 's', behind: [{ text: 't', source: 's' }] }) : surah(i + 1),
      ]),
    ),
    chapters: [
      {
        id: 1,
        status: 'draft',
        title: 'c',
        years: '610',
        start: 600,
        end: 640,
        arabic: 'ا',
        calligraphy: 'scene.a',
        scene: 'scene.a',
        storyPart: 1,
        line: 'l',
      },
    ],
    stretches: [{ id: 1, j0: 1, j1: 30, fromSurah: 1, toSurah: 114, scene: 'scene.a' }],
    storyParts: [
      {
        part: 1,
        status: 'draft',
        title: 't',
        years: 'y',
        place: 'p',
        stop: 's',
        calligraphy: 'scene.a',
        scene: 'scene.a',
        surahs: [1],
        intro: 'i',
        keyAyah: '96:1-5',
        steps: [{ kind: 'step', heading: 'h', text: 't', source: 's' }],
      },
    ],
    stage: [
      {
        part: 1,
        pos: '50% 50%',
        stepPos: '50% 50%',
        stepScale: 1,
        mobilePos: '50% 50%',
        mark: 610,
      },
    ],
    feelingsIndex: ['sad'],
    feelings: new Map([
      [
        'sad',
        {
          slug: 'sad',
          status: 'draft',
          label: 'Sad',
          arabic: 'حزن',
          line: 'l',
          steps: Array.from({ length: 3 }, () => ({
            verses: '93:3',
            occasion: { kind: 'story' as const, text: 't', source: 's' },
          })),
          dua: { verses: '21:87', who: 'w', context: 'c', link: 'yunus' },
        },
      ],
    ]),
    duas: {
      duas: [{ id: 'yunus', status: 'draft', verses: '21:87', title: 't', who: 'w', when: 'w', note: 'n' }],
      needs: [{ id: 'hardship', label: 'l', chip: 'c', line: 'l', duas: ['yunus'] }],
      people: [],
    },
    today: {
      dateLocale: 'en-GB',
      periods: [
        { id: 'dawn', from: '03:00', scene: 'scene.a', ink: 'light' },
        { id: 'day', from: '06:00', scene: 'scene.a', ink: 'dark' },
      ],
      greetings: [{ from: '03:00', copy: 'hello' }],
      countdownDays: 62,
      fridaySurah: 96,
      countdownSurah: 1,
      storyOfDay: [96],
      feelings: ['sad'],
      seasonScene: 'scene.a',
      reflectSurah: 96,
      links: { journey: '/journey', feeling: '/feelings/{slug}' },
    },
    search: {
      badges: { juzPrefix: 'J', story: '✦', page: '→' },
      defaults: [{ id: 'story', badge: '✦', storyPart: 1, titleKey: 'storyTitle', subKey: 'storySub' }],
      pages: [{ id: 'quran', href: '/quran', subKey: 'pageSub' }],
      shortcuts: [],
      aliases: {},
    },
    explore: {
      hero: 'scene.a',
      cards: [
        {
          id: 'feelings',
          href: '/feelings',
          icon: 'feelings',
          image: 'scene.a',
          title: 'Feelings',
          meta: 'Meta',
          description: 'Desc.',
        },
      ],
      categories: [{ id: 'heart', title: 'Heart', lead: 'l', items: ['feelings'] }],
    },
    theyAsk: {
      questions: [
        {
          id: 'new-moons',
          verses: ['2:189'],
          topic: 'The new moons',
          question: 'What are the new moons for?',
          asker: 'People',
          context: 'Context.',
          source: 'Ibn Kathir on 2:189',
          note: null,
        },
      ],
    },
    ...patch,
  };
}

const options: CheckOptions = { complete: false, publicFileExists: () => true };
const messages = (content: ContentBundle, opts = options) =>
  checkReferences(content, opts).map((p) => p.message);

describe('checkReferences', () => {
  it('passes a consistent bundle', () => {
    expect(checkReferences(bundle(), options)).toEqual([]);
  });

  it('warns about a missing surah file before M3 and fails with --complete', () => {
    const content = bundle();
    content.surahs.delete(68);
    expect(checkReferences(content, options)).toEqual([
      { level: 'warning', file: 'surahs/068.json', message: 'missing' },
    ]);
    expect(checkReferences(content, { ...options, complete: true })[0]?.level).toBe('error');
  });

  it('catches unknown image, chapter, dua and story part references', () => {
    const content = bundle();
    content.surahs.set(2, surah(2, { image: 'scene.nope', chapter: 9 }));
    content.duas.needs[0]?.duas.push('ghost');
    const chapter = content.chapters[0];
    if (chapter) chapter.storyPart = 7;
    const found = messages(content);
    expect(found).toContain('image "scene.nope" is not in images.json');
    expect(found).toContain('chapter 9 is not in journey/chapters.json');
    expect(found).toContain('"hardship" lists dua "ghost", which doesn\'t exist');
    expect(found).toContain("chapter 1: story part 7 doesn't exist");
  });

  it('checks verse keys, including ayah counts when they are known', () => {
    const content = bundle();
    content.surahs.set(3, surah(3, { behind: [{ text: 't', source: 's', verses: '112:5' }] }));
    expect(messages(content)).toEqual([]);
    expect(messages(content, { ...options, ayahCounts: new Map([[112, 4]]) })).toEqual([
      '"112:5" goes past the end of surah 112 (4 ayahs)',
    ]);
  });

  it('needs each chapter to be one run in revelation order', () => {
    const content = bundle();
    const [first] = content.chapters;
    if (!first) throw new Error('fixture has no chapter');
    content.chapters.push({ ...first, id: 2 });
    content.surahs.set(3, surah(3, { chapter: 2 }));
    expect(messages(content)).toContain("chapter 1's surahs are not together in revelation order");
  });

  it('checks that a juz name points at a real ayah', () => {
    const content = bundle({ juzNames: [{ juz: 1, nameFrom: '112:5', word: 1, transliteration: 't' }] });
    expect(messages(content)).toEqual([]);
    expect(messages(content, { ...options, ayahCounts: new Map([[112, 4]]) })).toEqual([
      '"112:5" goes past the end of surah 112 (4 ayahs)',
    ]);
  });

  it('needs one staging entry for each story part, and none extra', () => {
    const entry = (part: number) => ({
      part,
      side: 'left' as const,
      pos: '50% 50%',
      stepPos: '50% 50%',
      stepScale: 1,
      mobilePos: '50% 50%',
      mark: 610,
    });
    expect(messages(bundle({ stage: [] }))).toEqual(['part 1 has no entry']);
    expect(messages(bundle({ stage: [entry(1), entry(1)] }))).toEqual(['part 1 is staged twice']);
    expect(messages(bundle({ stage: [entry(1), entry(2)] }))).toEqual(['part 2 is not in story/parts.json']);
  });

  it('needs the stretches to cover juz 1–30 once, in order', () => {
    const at = (j0: number, j1: number, id = j0) => ({
      id,
      j0,
      j1,
      fromSurah: 1,
      toSurah: 2,
      scene: 'scene.a',
    });
    expect(messages(bundle({ stretches: [at(1, 15), at(16, 30)] }))).toEqual([]);
    expect(messages(bundle({ stretches: [at(1, 15), at(17, 30)] }))).toEqual([
      'stretches must cover juz 1 to 30 once, in order: juz 16 is missing',
    ]);
    expect(messages(bundle({ stretches: [at(1, 16), at(16, 30)] }))).toEqual([
      'stretches must cover juz 1 to 30 once, in order: juz 16 is repeated',
    ]);
    expect(messages(bundle({ stretches: [at(1, 29)] }))).toEqual([
      'stretches must cover juz 1 to 30 once, in order: juz 30 is missing',
    ]);
    expect(messages(bundle({ stretches: [at(5, 1)] }))).toContain('stretch 5: "j0" must not be after "j1"');
    expect(messages(bundle({ stretches: [at(1, 15), at(16, 30, 1)] }))).toContain(
      'stretch 1 is listed twice',
    );
    expect(messages(bundle({ stretches: [{ ...at(1, 30), scene: 'scene.none' }] }))).toContain(
      'image "scene.none" is not in images.json',
    );
  });

  it("needs a stretch's first and last surahs in its first and last juz, in order", () => {
    const juzSurahs = new Map([
      [1, [1, 2]],
      [2, [2, 3]],
    ]);
    const at = (fromSurah: number, toSurah: number) =>
      bundle({ stretches: [{ id: 1, j0: 1, j1: 30, fromSurah, toSurah, scene: 'scene.a' }] });
    const withJuz = { ...options, juzSurahs };
    expect(messages(at(1, 114), withJuz)).not.toContain(expect.stringMatching(/surah/));
    expect(messages(at(3, 114), withJuz)).toContain('stretch 1: surah 3 is not in juz 1, where it starts');
    expect(messages(at(1, 2), { ...options, juzSurahs: new Map([...juzSurahs, [30, [114]]]) })).toContain(
      'stretch 1: surah 2 is not in juz 30, where it ends',
    );
    expect(messages(at(9, 4))).toContain('stretch 1: "fromSurah" must not be after "toSurah"');
  });

  it('requires image files on disk and a full revelation order', () => {
    const found = messages(bundle({ revelationOrder: [1, 1] }), {
      ...options,
      publicFileExists: () => false,
    });
    expect(found.some((m) => m.includes("which isn't in public/"))).toBe(true);
    expect(found.some((m) => m.startsWith('must list every surah once'))).toBe(true);
  });

  it('needs a copy label for every nav and footer link', () => {
    expect(messages(bundle({ copy: { ...bundle().copy, nav: {} } }))).toEqual([
      'nav "quran" needs a label at nav.quran in copy/en.json',
      'page "quran" needs a label at nav.quran in copy/en.json',
    ]);
  });

  it('keeps feelings/index.json and the feeling files in step', () => {
    const content = bundle({ feelingsIndex: ['sad', 'lost'] });
    expect(messages(content)).toContain('lists "lost", but feelings/lost.json is missing');
  });

  it("warns when our revelation order differs from QF's", () => {
    const qfRevelationOrder = Array.from({ length: 114 }, (_, i) => i + 1);
    expect(checkReferences(bundle(), { ...options, qfRevelationOrder })).toEqual([]);
    [qfRevelationOrder[0], qfRevelationOrder[1]] = [2, 1];
    expect(checkReferences(bundle(), { ...options, qfRevelationOrder })).toEqual([
      {
        level: 'warning',
        file: 'revelation-order.json',
        message: "2 surahs are placed differently from QF's revelation_order: 1, 2",
      },
    ]);
  });

  it('checks what the landing page points at', () => {
    const content = bundle();
    content.landing.feelings.push('lost');
    content.landing.wrapped[0] = { value: '1', line: 'missing', image: 'scene.a' };
    content.surahs.set(96, surah(96));
    const found = messages(content);
    expect(found).toContain('feeling "lost" has no feelings/lost.json');
    expect(found).toContain('"missing" needs a label at landing.missing in copy/en.json');
    expect(found).toContain('story surah 96 needs a "moment" in its surah file');
  });

  it('requires video files on disk', () => {
    const found = messages(bundle(), { ...options, publicFileExists: (src) => !src.endsWith('.mp4') });
    expect(found).toContain('"video.a" points at /video/a.mp4, which isn\'t in public/');
  });

  it('needs every Discover card in exactly one category, and every category entry to be a card', () => {
    const content = bundle();
    const [card] = content.explore.cards;
    if (!card) throw new Error('the fixture needs a Discover card');
    content.explore.cards.push({ ...card, id: 'loose' });
    content.explore.categories.push({ id: 'study', title: 'Study', lead: 'l', items: [card.id, 'gone'] });
    const found = messages(content);
    expect(found).toContain('card "loose" is in no category');
    expect(found).toContain(`card "${card.id}" is in the categories more than once`);
    expect(found).toContain('category "study" names card "gone", which doesn\'t exist');
  });

  it('checks what Today picks from', () => {
    const base = bundle();
    const found = messages(
      bundle({
        today: {
          ...base.today,
          dateLocale: 'en_GB',
          periods: [
            { id: 'day', from: '06:00', scene: 'scene.missing', ink: 'dark' },
            { id: 'dawn', from: '03:00', scene: 'scene.a', ink: 'light' },
          ],
          greetings: [{ from: '03:00', copy: 'nope' }],
          storyOfDay: [96, 2],
          fridaySurah: 2,
          feelings: ['sad', 'bored'],
        },
      }),
    );
    expect(found).toEqual(
      expect.arrayContaining([
        'periods must be in time order with no repeats (03:00)',
        'image "scene.missing" is not in images.json',
        'greeting "nope" is not in the copy file\'s today group',
        'story-of-the-day surah 2 needs a moment, a short line and a story behind it',
        "Friday's surah 2 needs a story behind it",
        'feeling "bored" is not in feelings/index.json',
        'dateLocale "en_GB" is not a locale this runtime can format',
      ]),
    );
    expect(messages(bundle())).toEqual([]);
  });
});
