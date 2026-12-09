import { describe, expect, it } from 'vitest';
import { copyGroup } from '../content/copy.ts';
import { getImage } from '../content/images.ts';
import { getChapters } from '../content/journey.ts';
import { getRevelationOrder } from '../content/revelation-order.ts';
import { getStretches } from '../content/stretches.ts';
import { getSurahStories } from '../content/surahs.ts';
import type { Chapter } from '../qf/types.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { readerHref } from '../quran/route-params.ts';
import { storyPartHref } from '../story/routes.ts';
import { buildJourneyData } from './build-data.ts';
import type { ProgressGroup } from './progress.ts';
import { cardText, headAction, reachedValue, roadModel } from './road-model.ts';
import { stripRange } from './strip.ts';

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
const t = { journey: copyGroup('journey'), common: copyGroup('common') };
const data = buildJourneyData({
  qf,
  stories: await getSurahStories(),
  chapters: [...getChapters()],
  order: [...getRevelationOrder()],
  meta: getChapterMeta(),
  juzs: [...getJuzMeta()],
  stretches: [...getStretches()],
  juzNames: new Map([[2, 'name']]),
  countdownDays: 1,
  images: getImage,
});
const group = (firstUnread: number | null): ProgressGroup => ({
  id: 1,
  read: 0,
  total: 5,
  done: firstUnread === null,
  firstUnread,
  pct: 0,
});

describe('roadModel', () => {
  it('lays the juz road out as its stretches, a stop per juz, its names in the Quran font', () => {
    const juz = roadModel('juz', data, t, null);
    expect(juz.groups.map((g) => g.items)).toEqual(data.stretches.map((s) => s.juzs));
    expect([...juz.stops.keys()]).toEqual(data.juzStops.map((j) => j.number));
    expect(juz.stops.get(2)).toMatchObject({ arabic: 'name', quran: true, book: false });
    expect(juz.stops.get(1)?.arabic).toBe('');
    expect(juz.years).toBeNull();
  });

  it('lays the revelation road out as its chapters, a stop per surah', () => {
    const rev = roadModel('rev', data, t, null);
    expect(rev.groups.map((g) => g.items)).toEqual(data.chapters.map((c) => c.surahs));
    expect(rev.stops.size).toBe(114);
    expect(rev.years?.size).toBe(114);
  });

  it('links each chapter head to its story part on the revelation road only', () => {
    const rev = roadModel('rev', data, t, null);
    rev.heads.forEach((head, i) => {
      expect(head.story?.href).toBe(storyPartHref(data.chapters[i]?.storyPart ?? 0));
      expect(head.story?.label).toBe(t.journey.watchStory);
    });
    expect(rev.heads[0]?.story?.href).toBe('/story?part=1');
    expect(rev.heads[8]?.story?.href).toBe('/story?part=6');
    for (const head of roadModel('juz', data, t, null).heads) expect(head.story).toBeNull();
  });

  it('puts the strip ticks in order from the start', () => {
    for (const mode of ['rev', 'juz'] as const) {
      const ticks = roadModel(mode, data, t, null).ticks;
      expect(ticks[0]).toBe(0);
      expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
    }
  });
});

describe('reachedValue', () => {
  it('is the current juz on the juz road, and the end once all is read', () => {
    const juz = roadModel('juz', data, t, null);
    expect(reachedValue(juz, 3)).toBe(2.5);
    expect(reachedValue(juz, null)).toBe(stripRange('juz')[1]);
  });
});

describe('headAction', () => {
  const juz = roadModel('juz', data, t, null);

  it('waits for the reader’s progress', () => {
    expect(headAction(juz, data, t, 0, null)).toBeNull();
  });

  it('opens the first unread juz at its first ayah, as a button', () => {
    const start = data.juzStops[6]?.start ?? { surah: 0, ayah: 0 };
    expect(headAction(juz, data, t, 1, group(7))).toMatchObject({
      href: readerHref(start.surah, start.ayah),
      button: true,
    });
  });

  it('reads a finished stretch again from its first juz', () => {
    const j0 = data.stretches[1]?.j0 ?? 0;
    const start = data.juzStops[j0 - 1]?.start ?? { surah: 0, ayah: 0 };
    expect(headAction(juz, data, t, 1, group(null))?.href).toBe(readerHref(start.surah, start.ayah));
  });

  it('continues the revelation road with its first unread surah, as a link', () => {
    const rev = roadModel('rev', data, t, null);
    expect(headAction(rev, data, t, 0, group(96))).toMatchObject({ href: readerHref(96), button: false });
    expect(headAction(rev, data, t, 0, group(null))).toBeNull();
  });
});

describe('cardText', () => {
  it('opens a juz at its first ayah, with no story', () => {
    const juz = roadModel('juz', data, t, null);
    const card = cardText(juz, data, t, 1, 0, 'tonight');
    const start = data.juzStops[0]?.start ?? { surah: 0, ayah: 0 };
    expect(card).toMatchObject({
      readHref: readerHref(start.surah, start.ayah),
      storyHref: null,
      quran: true,
    });
  });

  it('opens a surah, and its story only when it has one', () => {
    const rev = roadModel('rev', data, t, null);
    for (const s of data.surahs) {
      const card = cardText(rev, data, t, s.number, 0, null);
      expect(card?.readHref).toBe(readerHref(s.number));
      expect(card?.storyHref !== null).toBe(s.hasStory);
    }
  });
});
