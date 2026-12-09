import { describe, expect, it } from 'vitest';
import { getImage } from '../content/images.ts';
import { getChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import type { SurahStory } from '../content/schemas.ts';
import { getStretches } from '../content/stretches.ts';
import { getSurahStories } from '../content/surahs.ts';
import type { Chapter } from '../qf/types.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { buildJourneyData } from './build-data.ts';

const qf: Chapter[] = getChapterMeta().map((m) => ({
  number: m.number,
  nameSimple: `S${m.number}`,
  nameArabic: 'س',
  nameTranslated: 'm',
  versesCount: m.versesCount,
  revelationPlace: m.revelationPlace,
  revelationOrder: m.revelationOrder,
  bismillahPre: m.bismillahPre,
  pages: m.pages,
}));

async function build(stories?: SurahStory[], stretches = [...getStretches()]) {
  return buildJourneyData({
    qf,
    stories: stories ?? (await getSurahStories()),
    chapters: [...getChapters()],
    order: [...getRevelationOrder()],
    meta: getChapterMeta(),
    juzs: [...getJuzMeta()],
    stretches,
    juzNames: new Map([[2, 'name']]),
    countdownDays: 1,
    images: getImage,
  });
}

describe('buildJourneyData', () => {
  it('carries each chapter’s story part from its content', async () => {
    const data = await build();
    expect(data.chapters.map((c) => c.storyPart)).toEqual(getChapters().map((c) => c.storyPart));
  });

  it('lists each chapter’s surahs so that together they run in revelation order', async () => {
    const data = await build();
    expect(data.chapters.flatMap((c) => c.surahs)).toEqual(data.order);
  });

  it('gives each surah its 1-based position in revelation order', async () => {
    const data = await build();
    data.order.forEach((n, i) => {
      expect(data.surahs[n - 1]?.ordinal).toBe(i + 1);
    });
  });

  it('estimates minutes from the ayah count, at least one', async () => {
    const data = await build();
    expect(data.surahs[1]?.ayahs).toBe(286);
    expect(data.surahs[1]?.minutes).toBe(72);
    const short = data.surahs.find((s) => s.ayahs === 3);
    expect(short?.minutes).toBe(1);
  });

  it('leaves a surah without a story with an empty line and no story sheet', async () => {
    const stories = (await getSurahStories()).filter((s) => s.number !== 1);
    const data = await build(stories);
    expect(data.surahs[0]?.line).toBe('');
    expect(data.surahs[0]?.hasStory).toBe(false);
    expect(data.chapters.flatMap((c) => c.surahs)).toEqual(data.order);
  });

  it('opens the story sheet only when the story has paragraphs behind it', async () => {
    const stories = await getSurahStories();
    const data = await build(stories);
    for (const story of stories) {
      expect(data.surahs[story.number - 1]?.hasStory).toBe(story.behind.length > 0);
    }
  });

  it('names each stretch from QF: the surahs its subtitle runs between', async () => {
    const data = await build();
    expect(data.stretches.flatMap((s) => s.juzs)).toEqual(data.juzStops.map((j) => j.number));
    for (const [i, s] of getStretches().entries()) {
      expect(data.stretches[i]?.from).toBe(`S${s.fromSurah}`);
      expect(data.stretches[i]?.to).toBe(`S${s.toSurah}`);
    }
  });

  it('throws when the content and the meta snapshot disagree', async () => {
    const [first] = getStretches();
    if (!first) throw new Error('no stretches');
    await expect(build(undefined, [{ ...first, j1: 31 }])).rejects.toThrow(/juz 31/);
  });

  it('gives each juz its fetched name, or none, and opens it at its first ayah', async () => {
    const data = await build();
    expect(data.juzStops[1]?.name).toBe('name');
    expect(data.juzStops[0]?.name).toBeNull();
    const first = getJuzMeta()[1]?.ranges[0];
    expect(data.juzStops[1]?.start).toEqual({ surah: first?.surah, ayah: first?.from });
    expect(data.juzStops[1]?.range.startsWith(`S${first?.surah} ${first?.surah}:${first?.from} – `)).toBe(
      true,
    );
  });
});
