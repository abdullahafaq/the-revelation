import type {
  ImageEntry,
  Chapter as JourneyChapterContent,
  Stretch,
  SurahStory,
} from '../content/schemas.ts';
import type { Chapter } from '../qf/types.ts';
import type { ChapterMeta, JuzMeta } from '../quran/meta.ts';
import { toTodayImage } from '../today/to-today-image.ts';
import { juzRangeLabel, juzStart } from './juz.ts';
import type { JourneyChapter, JourneyData, JourneyJuz, JourneyStretch, JourneySurah } from './types.ts';

export interface JourneyInput {
  qf: readonly Chapter[];
  stories: readonly SurahStory[];
  chapters: readonly JourneyChapterContent[];
  /** Surah numbers in revelation order. */
  order: readonly number[];
  meta: readonly ChapterMeta[];
  juzs: readonly JuzMeta[];
  stretches: readonly Stretch[];
  /** Each juz's name from QF's words; a juz missing here shows without one. */
  juzNames: ReadonlyMap<number, string>;
  countdownDays: number;
  images: (key: string) => ImageEntry;
}

/** About 15 seconds an ayah (the board's rvMinutes). */
function minutes(ayahs: number): number {
  return Math.max(1, Math.round(ayahs * 0.25));
}

/** The road's data from QF names, our stories and chapters, and the meta snapshot (pure). */
export function buildJourneyData(input: JourneyInput): JourneyData {
  const names = new Map(input.qf.map((c) => [c.number, c]));
  const storyOf = new Map(input.stories.map((s) => [s.number, s]));
  const ordinalOf = new Map(input.order.map((n, i) => [n, i + 1]));

  // A surah without a story file yet stays with its neighbour so each chapter is still one run.
  const chapterOf = new Map<number, number>();
  let last = input.chapters[0]?.id ?? 1;
  for (const n of input.order) {
    last = storyOf.get(n)?.chapter ?? last;
    chapterOf.set(n, last);
  }

  const surahs: JourneySurah[] = input.meta.map((meta) => {
    const qf = names.get(meta.number);
    const story = storyOf.get(meta.number);
    return {
      number: meta.number,
      name: qf?.nameSimple ?? String(meta.number),
      nameArabic: qf?.nameArabic ?? '',
      meaning: qf?.nameTranslated ?? '',
      ayahs: meta.versesCount,
      minutes: minutes(meta.versesCount),
      ordinal: ordinalOf.get(meta.number) ?? 0,
      chapter: chapterOf.get(meta.number) ?? last,
      line: story?.line ?? '',
      lineDraft: story?.status === 'draft',
      hasStory: (story?.behind.length ?? 0) > 0,
    };
  });

  const chapters: JourneyChapter[] = input.chapters.map((c) => {
    const calligraphy = input.images(c.calligraphy);
    return {
      id: c.id,
      title: c.title,
      short: c.short ?? null,
      years: c.years,
      start: c.start,
      end: c.end,
      line: c.line,
      draft: c.status === 'draft',
      calligraphy: { src: calligraphy.src, alt: calligraphy.alt },
      scene: toTodayImage(input.images(c.scene)),
      sceneKey: c.scene,
      storyPart: c.storyPart,
      surahs: input.order.filter((n) => chapterOf.get(n) === c.id),
    };
  });

  // Stretches and juz come from our content and meta.json, checked by content:check; a mismatch here
  // is a bug in that data, so it fails the render instead of drawing a road with holes.
  const surahNames = new Map(surahs.map((s) => [s.number, s.name]));
  const nameOf = (n: number) => {
    const name = surahNames.get(n);
    if (name === undefined) throw new Error(`surah ${n} is not in meta.json`);
    return name;
  };
  const juzStops: JourneyJuz[] = input.juzs.map((juz) => {
    const start = juzStart(juz.number, input.juzs);
    if (!start) throw new Error(`juz ${juz.number} has no ranges in meta.json`);
    return {
      number: juz.number,
      name: input.juzNames.get(juz.number) ?? null,
      range: juzRangeLabel(juz.number, input.juzs, surahNames),
      start,
    };
  });

  const known = new Set(juzStops.map((j) => j.number));
  const stretches: JourneyStretch[] = input.stretches.map((s) => {
    const juzs = Array.from({ length: s.j1 - s.j0 + 1 }, (_, i) => s.j0 + i);
    const missing = juzs.find((j) => !known.has(j));
    if (missing !== undefined) throw new Error(`stretch ${s.id}: juz ${missing} is not in meta.json`);
    return {
      id: s.id,
      j0: s.j0,
      j1: s.j1,
      juzs,
      from: nameOf(s.fromSurah),
      to: nameOf(s.toSurah),
      scene: toTodayImage(input.images(s.scene)),
      sceneKey: s.scene,
    };
  });

  return {
    surahs,
    chapters,
    order: [...input.order],
    juzs: [...input.juzs],
    juzStops,
    stretches,
    countdownDays: input.countdownDays,
  };
}
