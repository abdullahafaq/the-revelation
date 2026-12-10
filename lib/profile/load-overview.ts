import 'server-only';
import { getRevelationOrder } from '../content/revelation-order.ts';
import type { Stretch } from '../content/schemas.ts';
import { getStretches } from '../content/stretches.ts';
import { getChapters } from '../qf/content.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import type { JuzMeta } from '../quran/meta.ts';

/** What the Overview needs about the 114 surahs, worked out once when the page renders (D-037). */
export interface OverviewData {
  /** Surah number to its English name (QF), for every page of the profile. */
  names: Record<number, string>;
  /** Surahs in revelation order. */
  order: number[];
  /** Ayahs per surah, indexed by surah number minus one. */
  ayahCounts: number[];
  /** The Madani surahs; every other one is Makkan. */
  madani: number[];
  /** The 30 juz and the ayahs each spans, so the Juz stat counts juz done as Journey does. */
  juzs: JuzMeta[];
  /** Journey's six five-juz stretches, for section names on the mushaf road. */
  stretches: Stretch[];
}

/** One QF call for the names; a QfError is left to throw, as Today does. */
export async function loadOverviewData(): Promise<OverviewData> {
  const [chapters, meta] = [await getChapters(), getChapterMeta()];
  return {
    names: Object.fromEntries(chapters.map((chapter) => [chapter.number, chapter.nameSimple])),
    order: [...getRevelationOrder()],
    ayahCounts: meta.map((chapter) => chapter.versesCount),
    madani: meta.filter((chapter) => chapter.revelationPlace === 'madinah').map((chapter) => chapter.number),
    juzs: [...getJuzMeta()],
    stretches: [...getStretches()],
  };
}
