import { describe, expect, it } from 'vitest';
import { type CheckOptions, type ContentBundle, checkReferences } from './references.ts';
import type { SurahStory } from './schemas.ts';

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
      nav: [{ id: 'quran', href: '/quran', icon: 'quran' }],
      search: { href: '/search' },
      footerLinks: [{ id: 'privacy', href: '/privacy' }],
      signIn: false,
      prerenderSurahs: [1],
      quran: { translationId: 1, tafsirId: 1, defaultReciterId: 1 },
    },
    copy: { nav: { quran: 'Quran' }, footer: { privacy: 'Privacy' } },
    images: { 'scene.a': { src: '/images/a.webp', width: 1, height: 1, alt: 'A' } },
    revelationOrder: Array.from({ length: 114 }, (_, i) => i + 1),
    surahs: new Map(Array.from({ length: 114 }, (_, i) => [i + 1, surah(i + 1)])),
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

  it('requires image files on disk and a full revelation order', () => {
    const found = messages(bundle({ revelationOrder: [1, 1] }), {
      ...options,
      publicFileExists: () => false,
    });
    expect(found.some((m) => m.includes("which isn't in public/"))).toBe(true);
    expect(found.some((m) => m.startsWith('must list every surah once'))).toBe(true);
  });

  it('needs a copy label for every nav and footer link', () => {
    expect(messages(bundle({ copy: { nav: {}, footer: { privacy: 'Privacy' } } }))).toEqual([
      'nav "quran" needs a label at nav.quran in copy/en.json',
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
});
