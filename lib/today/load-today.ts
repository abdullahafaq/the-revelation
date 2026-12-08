import 'server-only';
import { cache } from 'react';
import { getFeelings } from '../content/feelings.ts';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import type { ImageEntry } from '../content/schemas.ts';
import { getSite } from '../content/site.ts';
import { getSurahStories } from '../content/surahs.ts';
import { getToday } from '../content/today.ts';
import { getChapters } from '../qf/content.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { fill } from '../text/template.ts';
import type { TodayData, TodayImage } from './types.ts';

export function toTodayImage(entry: ImageEntry): TodayImage {
  return {
    src: entry.src,
    portrait: entry.portrait ?? null,
    focal: entry.focal ?? null,
    base: entry.base ?? null,
  };
}

/**
 * The page's data: one QF call for the surah names, the rest from our content and meta.json. A
 * QfError is left to throw, so a failed first render is an uncached error page (D-031, D-037).
 */
export const loadToday = cache(async (): Promise<TodayData> => {
  const today = getToday();
  const [qfChapters, stories, feelings] = await Promise.all([
    getChapters(),
    getSurahStories(),
    getFeelings(),
  ]);
  const names = new Map(qfChapters.map((c) => [c.number, c]));
  const storyOf = new Map(stories.map((s) => [s.number, s]));
  const surahs = getChapterMeta().map((meta) => {
    const qf = names.get(meta.number);
    const story = storyOf.get(meta.number);
    return {
      number: meta.number,
      name: qf?.nameSimple ?? String(meta.number),
      nameArabic: qf?.nameArabic ?? '',
      meaning: qf?.nameTranslated ?? '',
      ayahs: meta.versesCount,
      line: story?.line ?? '',
      hasStory: (story?.behind.length ?? 0) > 0,
      chapter: story?.chapter ?? 1,
    };
  });
  const storyOfDay: TodayData['stories'] = {};
  for (const n of today.storyOfDay) {
    const story = storyOf.get(n);
    // content:check guarantees each has a moment and a short line.
    if (!story?.moment || !story.short) continue;
    storyOfDay[n] = {
      short: story.short,
      stage: story.moment.stage,
      year: story.moment.year,
      happening: story.moment.happening,
      image: toTodayImage(getImage(story.image)),
    };
  }
  const bySlug = new Map(feelings.map((f) => [f.slug, f]));
  const { feelings: feelingSlugs, seasonScene, ...content } = today;
  return {
    content,
    surahs,
    juzs: [...getJuzMeta()],
    revelationOrder: [...getRevelationOrder()],
    chapters: getJourneyChapters().map((c) => ({
      id: c.id,
      title: c.title,
      scene: toTodayImage(getImage(c.scene)),
    })),
    stories: storyOfDay,
    seasonImage: toTodayImage(getImage(seasonScene)),
    feelings: feelingSlugs.flatMap((slug) => {
      const feeling = bySlug.get(slug);
      return feeling ? [{ slug, label: feeling.label, href: fill(today.links.feeling, { slug }) }] : [];
    }),
    signIn: getSite().signIn,
  };
});
