import 'server-only';
import { cache } from 'react';
import { copy, copyGroup } from '../content/copy.ts';
import { getImage } from '../content/images.ts';
import { getChapters as getJourneyChapters } from '../content/journey.ts';
import { getRevelationOrder, neighbours } from '../content/revelation-order.ts';
import { buildReportHref, getReportTemplate, getSite, getTextIssueReportTemplate } from '../content/site.ts';
import { getSurahStories, getSurahStory } from '../content/surahs.ts';
import { getChapterInfo, getChapters, getVerse, getVersesPage } from '../qf/content.ts';
import type { Chapter } from '../qf/types.ts';
import { getShownReciters } from './load-reciters.ts';
import type { AroundSurah, ReaderData, ReaderImage, SurahLink } from './types.ts';

const BISMILLAH_IMAGE = 'calligraphy.bismillah';
/** The bismillah's English line is QF's translation of its first occurrence, never our text. */
const BISMILLAH_KEY = '1:1';

/** The mushaf's paintings, offered in ambient mode too, with the mushaf's own labels (D-153). */
function ambientScenes(): ReaderData['ambientScenes'] {
  const labels: Record<string, string | undefined> = copyGroup('recite');
  return getSite().quran.mushafBackdrops.map(({ id, image }) => ({
    id,
    label: labels[`backdrop${id[0]?.toUpperCase() ?? ''}${id.slice(1)}`] ?? id,
    image: toImage(image),
  }));
}

function toImage(key: string): ReaderImage {
  const image = getImage(key);
  return {
    src: image.src,
    portrait: image.portrait ?? null,
    width: image.width,
    height: image.height,
    alt: image.alt,
    focal: image.focal ?? null,
    base: image.base ?? null,
  };
}

/**
 * Everything the reader needs for one surah. Wrapped in React's cache so generateMetadata and the
 * page share one set of QF calls per render.
 */
export const loadSurah = cache(async (n: number): Promise<ReaderData> => {
  const site = getSite();
  const [chapters, firstPage, reciters, info, story, stories, bismillahVerse] = await Promise.all([
    getChapters(),
    getVersesPage(n, { translationId: site.quran.translationId }),
    getShownReciters(),
    getChapterInfo(n),
    getSurahStory(n),
    getSurahStories(),
    getVerse(BISMILLAH_KEY, { translationId: site.quran.translationId }),
  ]);
  const byNumber = new Map<number, Chapter>(chapters.map((c) => [c.number, c]));
  const chapter = byNumber.get(n);
  if (!chapter) throw new Error(`QF returned no chapter ${n}`);
  const storyByNumber = new Map(stories.map((s) => [s.number, s]));
  const lines = new Map(stories.map((s) => [s.number, s.line]));
  const order = getRevelationOrder();
  const revealedAt = new Map(order.map((s, i) => [s, i + 1]));
  const journey = getJourneyChapters();
  const chapterById = new Map(journey.map((c) => [c.id, c]));

  const orderIndex = order.indexOf(n);
  const aroundOffsets = [-2, -1, 1, 2];
  const aroundSameTime: AroundSurah[] = aroundOffsets.flatMap((offset) => {
    const targetNum = order[orderIndex + offset];
    if (targetNum === undefined) return [];
    const c = byNumber.get(targetNum);
    if (!c) return [];
    const st = storyByNumber.get(targetNum);
    const ch = (st ? chapterById.get(st.chapter) : undefined) ?? journey[0];
    const img = getImage(st?.image ?? ch?.scene ?? 'scene.safa-sunrise');
    return [
      {
        number: c.number,
        name: c.nameSimple,
        place: c.revelationPlace,
        line: st?.line ?? null,
        imageSrc: img.src,
        imageFocal: img.focal ?? null,
      },
    ];
  });

  const link = (number: number | null): SurahLink | null => {
    const c = number === null ? undefined : byNumber.get(number);
    if (!c) return null;
    return {
      number: c.number,
      name: c.nameSimple,
      meaning: c.nameTranslated,
      versesCount: c.versesCount,
      revealed: revealedAt.get(c.number) ?? 0,
      line: lines.get(c.number) ?? null,
    };
  };

  const place = neighbours(n);
  const era = journey.find((c) => c.id === story?.chapter) ?? journey[0];
  if (!era) throw new Error('content/journey/chapters.json is empty');
  const nextEra = journey.find((c) => c.id === era.id + 1) ?? null;
  const bismillah = getImage(BISMILLAH_IMAGE);

  return {
    surah: {
      number: n,
      name: chapter.nameSimple,
      nameArabic: chapter.nameArabic,
      meaning: chapter.nameTranslated,
      versesCount: chapter.versesCount,
      place: chapter.revelationPlace,
      revealed: revealedAt.get(n) ?? 0,
      bismillah: chapter.bismillahPre,
      pages: chapter.pages,
    },
    firstPage,
    reciters,
    defaultReciterId: site.quran.defaultReciterId,
    calmReciterIds: site.quran.calmReciters,
    ambientScenes: ambientScenes(),
    ambientDayScenes: site.quran.ambientDayScenes,
    translationName: copy('footer.defaultTranslation'),
    translations: site.quran.translations,
    defaultTranslationId: site.quran.translationId,
    info,
    story: {
      draft: story?.status !== 'reviewed',
      line: story?.line ?? null,
      behind: (story?.behind ?? []).map((p) => ({
        text: p.text,
        source: p.source,
        verses: p.verses ?? null,
      })),
      moment: story?.moment
        ? {
            place: story.moment.place,
            year: story.moment.year,
            stage: story.moment.stage,
            happening: story.moment.happening,
            known: story.moment.known,
            highlight: story.moment.highlight,
            listen: story.moment.listen,
          }
        : null,
      prompt: story?.moment?.prompt ?? null,
    },
    image: toImage(story?.image ?? era.scene),
    bismillah: {
      src: bismillah.src,
      width: bismillah.width,
      height: bismillah.height,
      alt: bismillah.alt,
      translation: bismillahVerse.translation,
    },
    neighbours: {
      nextRevealed: link(place.next),
      nextMushaf: link(n < 114 ? n + 1 : null),
      previousRevealed: link(place.prev),
    },
    aroundSameTime,
    era: {
      id: era.id,
      title: era.title,
      years: era.years,
      surahs: stories
        .filter((s) => s.chapter === era.id)
        .map((s) => s.number)
        .sort((a, b) => (revealedAt.get(a) ?? 0) - (revealedAt.get(b) ?? 0)),
      next: nextEra
        ? { title: nextEra.title, year: nextEra.years.split(/[–-]/)[0]?.trim() ?? nextEra.years }
        : null,
    },
    reportHref: buildReportHref({ context: chapter.nameSimple, path: `/quran/${chapter.number}` }),
    siteUrl: site.url,
    reportTemplate: getReportTemplate(),
    textIssueReportTemplate: getTextIssueReportTemplate(),
    quranComVerseUrl: site.quran.quranComVerseUrl,
  };
});
