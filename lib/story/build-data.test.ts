import { describe, expect, it } from 'vitest';
import type { Chapter as ChapterContent, ImageEntry, StageEntry, StoryPart } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { buildStoryData, type StoryInput, storyVerseKeys } from './build-data.ts';

const image: ImageEntry = { src: '/images/a.webp', width: 10, height: 20, alt: 'A' };
const verse = (key: string, translation = 't'): Verse => {
  const [surah = '', number = ''] = key.split(':');
  return {
    key,
    number: Number(number),
    text: surah,
    words: [],
    translation,
    page: 1,
    juz: 1,
    hizb: 1,
    sajdah: false,
  };
};
const qfChapter = (number: number, nameSimple: string): Chapter => ({
  number,
  nameSimple,
  nameArabic: 'س',
  nameTranslated: 'm',
  versesCount: 10,
  revelationPlace: 'makkah',
  revelationOrder: number,
  bismillahPre: true,
  pages: [1, 1],
});

const part = (n: number, patch: Partial<StoryPart> = {}): StoryPart => ({
  part: n,
  status: 'draft',
  title: `Part ${n}`,
  years: '610',
  place: 'p',
  stop: 's',
  calligraphy: 'c',
  scene: 's',
  surahs: [96],
  intro: 'i',
  keyAyah: '96:1-5',
  steps: [
    { kind: 'step', heading: 'h1', text: 't1', source: 'src1' },
    { kind: 'ayah', verses: '96:1-5' },
    { kind: 'step', heading: 'h2', text: 't2', source: 'src2' },
  ],
  ...patch,
});
const stage = (n: number): StageEntry => ({
  part: n,
  side: 'left',
  pos: '50% 50%',
  stepPos: '50% 50%',
  stepScale: 1,
  mobilePos: '50% 50%',
  mark: 610,
});
const chapter = (id: number, storyPart: number): ChapterContent => ({
  id,
  status: 'draft',
  title: 'c',
  years: '610',
  start: 600,
  end: 640,
  arabic: 'ا',
  calligraphy: 'c',
  scene: 's',
  storyPart,
  line: 'l',
});

function input(patch: Partial<StoryInput> = {}): StoryInput {
  return {
    parts: [part(1), part(2, { keyAyah: '70:5' })],
    stage: [stage(1), stage(2)],
    chapters: [chapter(1, 1), chapter(2, 2)],
    stories: [
      { number: 96, chapter: 1 },
      { number: 68, chapter: 1 },
      { number: 73, chapter: 1 },
      { number: 74, chapter: 2 },
    ],
    qf: [qfChapter(96, 'Al-Alaq'), qfChapter(70, "Al-Ma'arij"), qfChapter(68, 'Al-Qalam')],
    ayahs: new Map([
      ['96:1-5', [96, 96, 96, 96, 96].map((_, i) => verse(`96:${i + 1}`, `v${i + 1}`))],
      ['70:5', [verse('70:5')]],
    ]),
    order: [96, 68],
    images: () => image,
    reciters: { defaultId: 7, shownIds: [7, 9] },
    ...patch,
  };
}

describe('buildStoryData', () => {
  it('lays a part out as open, its steps, then an end', () => {
    const [first] = buildStoryData(input()).parts;
    expect(first?.screens.map((s) => s.kind)).toEqual(['open', 'step', 'ayah', 'step', 'end']);
  });

  it('ends the last part with the final screen and its key ayah, context and source', () => {
    const last = part(2, {
      keyAyah: '70:5',
      keyAyahContext: 'ctx',
      keyAyahSource: 'src',
      steps: [{ kind: 'step', heading: 'h', text: 't', source: 's' }],
    });
    const data = buildStoryData(input({ parts: [part(1), last] }));
    const screens = data.parts[1]?.screens;
    expect(screens?.map((s) => s.kind)).toEqual(['open', 'step', 'final']);
    expect(screens?.at(-1)).toMatchObject({ kind: 'final', context: 'ctx', source: 'src' });
    expect(data.parts[1]?.screens.at(-1)).toMatchObject({ ayah: { key: '70:5' } });
  });

  it('gives a final screen without context or source null for both', () => {
    const data = buildStoryData(input());
    expect(data.parts[1]?.screens.at(-1)).toEqual({
      kind: 'final',
      ayah: expect.objectContaining({ key: '70:5' }),
      context: null,
      source: null,
    });
  });

  it('keeps a map step’s stop and its ayah', () => {
    const map: StoryPart['steps'][number] = {
      kind: 'map',
      stop: 2,
      heading: 'h',
      text: 't',
      source: 's',
      verses: '70:5',
    };
    const data = buildStoryData(input({ parts: [part(1, { steps: [map] }), part(2)] }));
    expect(data.parts[0]?.screens[1]).toMatchObject({ kind: 'map', stop: 2, ayah: { key: '70:5' } });
  });

  it('counts the surahs of the part’s chapters that the end does not list as "more"', () => {
    const data = buildStoryData(input());
    // Chapter 1 holds 96, 68 and 73; part 1 lists 96.
    expect(data.parts[0]?.screens.at(-1)).toMatchObject({
      kind: 'end',
      chips: [{ number: 96, name: 'Al-Alaq' }],
      more: 2,
      next: { part: 2, title: 'Part 2' },
    });
  });

  it('never counts more than the surahs there are, or below zero', () => {
    const data = buildStoryData(input({ parts: [part(1, { surahs: [96, 68, 73, 5] }), part(2)] }));
    expect(data.parts[0]?.screens.at(-1)).toMatchObject({ more: 0 });
  });

  it('writes a reference with the QF name and an en dash for a range', () => {
    const data = buildStoryData(input());
    expect(data.parts[0]?.screens[2]).toMatchObject({ ayah: { ref: 'Al-Alaq 96:1–5' } });
    expect(data.parts[1]?.screens.at(-1)).toMatchObject({ ayah: { ref: "Al-Ma'arij 70:5" } });
  });

  it('joins the translations of a range with a space', () => {
    const data = buildStoryData(input());
    expect(data.parts[0]?.screens[2]).toMatchObject({ ayah: { translation: 'v1 v2 v3 v4 v5' } });
  });

  it('marks a draft part and not a reviewed one', () => {
    const data = buildStoryData(input({ parts: [part(1), part(2, { status: 'reviewed' })] }));
    expect(data.parts.map((p) => p.draft)).toEqual([true, false]);
  });

  it('names the first revelation from QF and passes the reciters through', () => {
    const data = buildStoryData(input());
    expect(data.firstSurah).toEqual({ number: 96, name: 'Al-Alaq' });
    expect(data.reciters).toEqual({ defaultId: 7, shownIds: [7, 9] });
  });

  it('fails loudly when a key was not loaded, rather than showing an empty ayah', () => {
    expect(() => buildStoryData(input({ ayahs: new Map() }))).toThrow('96:1-5');
  });
});

describe('storyVerseKeys', () => {
  it('lists each key once across key ayahs and steps', () => {
    expect(storyVerseKeys([part(1), part(2, { keyAyah: '96:1-5' })])).toEqual(['96:1-5']);
    expect(storyVerseKeys([part(1), part(2, { keyAyah: '70:5' })])).toEqual(['96:1-5', '70:5']);
  });
});
