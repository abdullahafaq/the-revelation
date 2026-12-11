import { readerHref, storyHref } from '../quran/route-params.ts';
import { storyPartHref } from '../story/routes.ts';
import { ordinal } from '../text/ordinal.ts';
import { fill } from '../text/template.ts';
import { chapterGroups } from './groups.ts';
import type { EndSignInput, GroupInput, JourneyMode } from './layout-types.ts';
import type { Hint, ProgressGroup } from './progress.ts';
import { HIJRAH_YEAR, type StripLabel, stopYears, stripFraction, stripRange } from './strip.ts';
import type { JourneyCopy, JourneyData } from './types.ts';

/** What a stop's label says, on either road. */
export interface StopText {
  name: string;
  /** Its Arabic name, or '' when there is none (a juz name QF didn't give in time). */
  arabic: string;
  /** The Arabic is Quran words (a juz's name, D-036), set in QF's font; otherwise a surah's name. */
  quran: boolean;
  /** A juz's verse range, on a line of its own. */
  sub: string | null;
  /** The surah has a story to open (the book icon). */
  book: boolean;
  /** The stop's screen-reader name before its state (read, up next, tonight)… */
  aria: string;
  /** …and what follows the state. */
  ariaEnd: string;
}

/** What a group's header, its panel row, the chip and the strip say: a chapter, or a stretch of juz. */
export interface HeadText {
  id: number;
  /** The chapter's calligraphy, or the stretch's numerals ("١ – ٥": digits, not Quran text). */
  mark:
    | { kind: 'image'; src: string; alt: string; width: number; height: number }
    | { kind: 'numerals'; text: string };
  kicker: string;
  title: string;
  /** The stretch's "Al-Fatihah to An-Nisa". */
  sub: string | null;
  line: string;
  draft: boolean;
  aria: string;
  /** The panel row's title. */
  row: string;
  chip: string;
  /** The strip's value text while this group is in view. */
  stripText: string;
  sceneKey: string;
  total: number;
  /** "Watch the story" on the revelation road, which doesn't wait for progress; null on the juz road. */
  story: { label: string; href: string } | null;
}

/** The header's action once the reader's progress is known. */
export interface HeadAction {
  label: string;
  href: string;
  /** "Read Juz n" is a button; "Continue: …" a link. */
  button: boolean;
}

/** A stop's card. */
export interface CardText {
  aria: string;
  kicker: string;
  title: string;
  arabic: string;
  quran: boolean;
  meta: string;
  line: string;
  lineDraft: boolean;
  readHref: string;
  storyHref: string | null;
}

/** One road, revelation or juz, as the page draws it: everything that doesn't depend on progress. */
export interface RoadModel {
  mode: JourneyMode;
  groups: GroupInput[];
  heads: HeadText[];
  stops: ReadonlyMap<number, StopText>;
  endSign: EndSignInput;
  listLabel: string;
  stripLabel: string;
  /** Each group's tick on the strip, 0–1. */
  ticks: number[];
  stripLabels: StripLabel[];
  /** Each stop's place on the 610–632 strip (revelation road only). */
  years: ReadonlyMap<number, number> | null;
}

// The board's strip labels on the juz road: juz 1 at the start, juz 16 where it begins, juz 30 at the end.
const JUZ_STRIP_MARKS = [
  [1, 0.5, 'start'],
  [16, 15.5, 'middle'],
  [30, 30.5, 'end'],
] as const;
// A stretch's tick sits where its first juz begins.
const JUZ_START = 0.5;

// Arabic-Indic digits for the stretch's numerals; numbers, not Quran text.
const arabicDigits = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });

function revModel(data: JourneyData, t: JourneyCopy): RoadModel {
  const j = t.journey;
  const heads = data.chapters.map((c): HeadText => {
    const total = c.surahs.length;
    return {
      id: c.id,
      mark: {
        kind: 'image',
        src: c.calligraphy.src,
        alt: c.calligraphy.alt,
        width: c.calligraphy.width,
        height: c.calligraphy.height,
      },
      kicker: fill(total === 1 ? j.chapterKickerOne : j.chapterKicker, {
        id: c.id,
        years: c.years,
        n: total,
      }),
      title: c.title,
      sub: null,
      line: c.line,
      draft: c.draft,
      aria: fill(j.chapterAria, { id: c.id, title: c.title }),
      row: c.short ?? c.title,
      chip: fill(j.mobileChipChapter, { n: c.id, title: c.title }),
      stripText: fill(j.stripText, { n: c.id, title: c.title }),
      sceneKey: c.sceneKey,
      total,
      story: { label: j.watchStory, href: storyPartHref(c.storyPart) },
    };
  });
  const stops = new Map(
    data.surahs.map((s): [number, StopText] => [
      s.number,
      {
        name: s.name,
        arabic: s.nameArabic,
        quran: false,
        sub: null,
        book: s.knownStory,
        aria: fill(j.stopAria, { n: s.number, surah: s.name, meaning: s.meaning }),
        ariaEnd: s.knownStory ? j.stopAriaHasStory : '',
      },
    ]),
  );
  return {
    mode: 'rev',
    groups: chapterGroups(data.chapters),
    heads,
    stops,
    endSign: { name: j.endSignName, year: j.endSignYear, arabic: true },
    listLabel: j.chaptersListAria,
    stripLabel: j.stripAriaRevelation,
    ticks: data.chapters.map((c, i) => (i === 0 ? 0 : stripFraction(c.start, 'rev'))),
    stripLabels: [
      { at: 0, text: j.stripStartLabel, align: 'start' },
      { at: stripFraction(HIJRAH_YEAR, 'rev'), text: j.stripHijrahLabel, align: 'middle' },
      { at: 1, text: j.stripEndLabel, align: 'end' },
    ],
    years: stopYears(data.chapters),
  };
}

function juzModel(data: JourneyData, t: JourneyCopy, tonight: number | null): RoadModel {
  const j = t.journey;
  const juzName = (n: number) => fill(j.juzLabel, { n });
  const heads = data.stretches.map((s): HeadText => {
    const title = fill(j.partTitle, { a: s.j0, b: s.j1 });
    const sub = fill(j.partSub, { from: s.from, to: s.to });
    return {
      id: s.id,
      mark: {
        kind: 'numerals',
        text: fill(j.partNumerals, { a: arabicDigits.format(s.j0), b: arabicDigits.format(s.j1) }),
      },
      kicker: fill(j.partKicker, { id: s.id, n: s.juzs.length }),
      title,
      sub,
      line: tonight === null ? j.partLine : fill(j.partLineRamadan, { a: s.j0, b: s.j1, n: tonight }),
      draft: false,
      aria: title,
      row: title,
      chip: fill(j.mobileChipPart, { title, sub }),
      stripText: title,
      sceneKey: s.sceneKey,
      total: s.juzs.length,
      story: null,
    };
  });
  const stops = new Map(
    data.juzStops.map((juz): [number, StopText] => [
      juz.number,
      {
        name: juzName(juz.number),
        arabic: juz.name ?? '',
        quran: true,
        sub: juz.range,
        book: false,
        aria: fill(j.juzStopAria, { n: juz.number, range: juz.range }),
        ariaEnd: '',
      },
    ]),
  );
  const last = data.juzStops.at(-1);
  const lastSurah = last ? data.juzs[last.number - 1]?.ranges.at(-1)?.surah : undefined;
  return {
    mode: 'juz',
    groups: data.stretches.map((s, i) => ({
      id: s.id,
      items: s.juzs,
      signName: heads[i]?.title ?? '',
      signYear: s.from,
    })),
    heads,
    stops,
    endSign: {
      name: last ? juzName(last.number) : '',
      year: lastSurah ? (data.surahs[lastSurah - 1]?.name ?? '') : '',
      arabic: false,
    },
    listLabel: j.juzListAria,
    stripLabel: j.stripAriaMushaf,
    ticks: data.stretches.map((s) => stripFraction(s.j0 - JUZ_START, 'juz')),
    stripLabels: JUZ_STRIP_MARKS.map(([n, at, align]) => ({
      at: stripFraction(at, 'juz'),
      text: juzName(n),
      align,
    })),
    years: null,
  };
}

/** The road for `mode`. `tonight` is Ramadan's night (the juz road's line names it), else null. */
export function roadModel(mode: JourneyMode, data: JourneyData, t: JourneyCopy, tonight: number | null) {
  return mode === 'rev' ? revModel(data, t) : juzModel(data, t, tonight);
}

/** Where the reader has reached on the strip, as a strip value: the current stop's, else the end. */
export function reachedValue(model: RoadModel, current: number | null): number {
  const [, end] = stripRange(model.mode);
  if (current === null) return end;
  return model.years ? (model.years.get(current) ?? end) : current - JUZ_START;
}

/**
 * The header's action for a group: on the revelation road "Continue" to its first unread surah; on
 * the juz road "Read Juz n" for its first unread juz, or "Read again" from its first once all are read.
 */
export function headAction(
  model: RoadModel,
  data: JourneyData,
  t: JourneyCopy,
  index: number,
  progress: ProgressGroup | null,
): HeadAction | null {
  if (!progress) return null;
  const next = progress.firstUnread;
  if (model.mode === 'rev') {
    const s = next === null ? undefined : data.surahs[next - 1];
    return s
      ? { label: fill(t.journey.continueLink, { surah: s.name }), href: readerHref(s.number), button: false }
      : null;
  }
  const stretch = data.stretches[index];
  const n = next ?? stretch?.j0;
  const start = n === undefined ? undefined : data.juzStops[n - 1]?.start;
  if (n === undefined || !start) return null;
  return {
    label: fill(next === null ? t.journey.readAgainButton : t.journey.readJuzButton, { n }),
    href: readerHref(start.surah, start.ayah),
    button: true,
  };
}

/** A stop's card. `tag` is the current stop's tag, or null for any other stop. */
export function cardText(
  model: RoadModel,
  data: JourneyData,
  t: JourneyCopy,
  id: number,
  group: number,
  tag: 'upNext' | 'tonight' | null,
): CardText | null {
  const j = t.journey;
  const title = model.heads[group]?.title ?? '';
  const kicker =
    tag === null ? title : fill(tag === 'tonight' ? j.popKickerTonight : j.popKickerUpNext, { title });
  if (model.mode === 'rev') {
    const s = data.surahs[id - 1];
    if (!s) return null;
    return {
      aria: fill(j.popAria, { surah: s.name, meaning: s.meaning }),
      kicker,
      title: s.name,
      arabic: s.nameArabic,
      quran: false,
      meta: fill(j.popMeta, { meaning: s.meaning, n: s.ayahs, min: s.minutes, ordinal: ordinal(s.ordinal) }),
      line: s.line,
      lineDraft: s.lineDraft,
      readHref: readerHref(s.number),
      storyHref: s.hasStory ? storyHref(s.number) : null,
    };
  }
  const juz = data.juzStops[id - 1];
  const stop = model.stops.get(id);
  if (!juz || !stop) return null;
  return {
    aria: stop.aria,
    kicker,
    title: stop.name,
    arabic: stop.arabic,
    quran: true,
    meta: fill(j.popJuzMeta, { range: juz.range }),
    line: '',
    lineDraft: false,
    readHref: readerHref(juz.start.surah, juz.start.ayah),
    storyHref: null,
  };
}

/** The desktop hint's text: stops of this group still ahead, else the next group's title. */
export function hintText(model: RoadModel, t: JourneyCopy, hint: Hint | null): string | null {
  if (hint?.kind === 'more')
    return fill(model.mode === 'rev' ? t.journey.hintMoreInChapter : t.journey.hintMoreJuz, {
      n: hint.count,
    });
  if (hint?.kind === 'next') return fill(t.journey.hintNext, { title: model.heads[hint.group]?.title ?? '' });
  return null;
}
