import type { Stretch } from '../content/schemas.ts';
import type { JourneyMode } from '../journey/layout-types.ts';
import type { JuzMeta } from '../quran/meta.ts';
import { SURAH_COUNT } from '../quran/verse-key.ts';
import { fill } from '../text/template.ts';
import type { RoadChapter } from './chapter.ts';
import type { RoadStop } from './overview.ts';

export interface RoadSign {
  /** The stop it stands before. */
  index: number;
  text: string;
}

/** Surahs 1 to 114 in mushaf order. */
export const MUSHAF_ORDER: readonly number[] = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);

/** The surah order for the chosen road mode. */
export function roadOrderSurahs(mode: JourneyMode, revelationOrder: readonly number[]): readonly number[] {
  return mode === 'juz' ? MUSHAF_ORDER : revelationOrder;
}

/** The first juz a surah appears in (1 to 30), or null if not found in metadata. */
export function surahJuz(surah: number, juzs: readonly JuzMeta[]): number | null {
  return juzs.find((juz) => juz.ranges.some((range) => range.surah === surah))?.number ?? null;
}

/** The Journey stretch (juz j0 to j1) that holds the start of `surah`. */
export function stretchForSurah(
  surah: number,
  juzs: readonly JuzMeta[],
  stretches: readonly Stretch[],
): Stretch | null {
  const juz = surahJuz(surah, juzs);
  if (juz === null) return null;
  return stretches.find((stretch) => juz >= stretch.j0 && juz <= stretch.j1) ?? null;
}

/** A stretch's section title in mushaf order (e.g. "Juz 1–5"), matching Journey's juz road. */
export function mushafSectionTitle(
  surah: number,
  juzs: readonly JuzMeta[],
  stretches: readonly Stretch[],
  partTitleTemplate: string,
): string {
  const stretch = stretchForSurah(surah, juzs, stretches);
  return stretch ? fill(partTitleTemplate, { a: stretch.j0, b: stretch.j1 }) : '';
}

/**
 * Signs along the visible road window, placed where the road crosses into a new chapter
 * (revelation order) or a new five-juz stretch (mushaf order).
 */
export function roadSigns(
  mode: JourneyMode,
  stops: readonly RoadStop[],
  chapters: readonly RoadChapter[],
  juzs: readonly JuzMeta[],
  stretches: readonly Stretch[],
  templates: { revSign: string; mushafPartTitle: string },
): RoadSign[] {
  const signs: RoadSign[] = [];
  if (mode === 'rev') {
    const chapterOf = new Map(chapters.flatMap((chapter) => chapter.surahs.map((surah) => [surah, chapter])));
    stops.forEach((stop, index) => {
      const before = stops[index - 1];
      const chapter = chapterOf.get(stop.surah);
      if (before && chapter && chapterOf.get(before.surah) !== chapter) {
        signs.push({
          index,
          text: fill(templates.revSign, { chapter: chapter.title, year: chapter.startYear }),
        });
      }
    });
    return signs;
  }

  stops.forEach((stop, index) => {
    const before = stops[index - 1];
    if (!before) return;
    const prevStretch = stretchForSurah(before.surah, juzs, stretches);
    const nextStretch = stretchForSurah(stop.surah, juzs, stretches);
    if (nextStretch && prevStretch?.id !== nextStretch.id) {
      signs.push({
        index,
        text: fill(templates.mushafPartTitle, { a: nextStretch.j0, b: nextStretch.j1 }),
      });
    }
  });
  return signs;
}
