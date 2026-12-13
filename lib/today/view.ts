import type { Goal, Note, ReadingSession } from '../progress/types.ts';
import { readerHref, storyHref } from '../quran/route-params.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import { fill } from '../text/template.ts';
import { dayMonthLabel } from './dates.ts';
import { type JourneyStop, journeyCard } from './journey.ts';
import { juzDone, type Portion, todaysPortion, type VersePosition } from './portion.ts';
import type { TodaySeason } from './season.ts';
import { storyOfDay } from './story-of-day.ts';
import type { TodayCopy, TodayData, TodayImage, TodaySurah } from './types.ts';

export interface Progress {
  read: Readonly<Record<number, string>>;
  last: ReadingSession | null;
  goal: Goal | null;
  note: Note | null;
}

export interface ReadingView {
  kicker: string;
  arabic: string;
  title: string;
  meta: string;
  hook: string;
  /** Only when the reader can open that surah's story sheet. */
  storyHref: string | null;
  /** The card's one reading button: it continues when the session is in today's portion. */
  start: { label: string; href: string };
  goalLink: string;
}

export interface ContinueView {
  name: string;
  arabic: string;
  position: string;
  percent: number;
  href: string;
}

export interface JourneyView {
  kicker: string;
  line: string;
  meta: string;
  link: string;
  href: string;
  image: TodayImage;
  road: JourneyStop[];
  /** The 30 nights: smaller, closer stops. */
  dense: boolean;
}

export interface SeasonView {
  kicker: string;
  title: string;
  text: string;
  /** `main` is the gold pill; otherwise the glass one (the countdown). */
  action: { label: string; href: string; main: boolean };
  link: { label: string; href: string } | null;
  /** Ramadan's tonight juz, which the reader can mark as read from the card; null on other days. */
  juz: number | null;
}

export interface StoryView {
  kicker: string;
  title: string;
  text: string;
  href: string;
  image: TodayImage;
}

export interface JournalView {
  note: { meta: string; text: string } | null;
  prompt: string;
  href: string;
  privacy: string;
}

export interface DayView {
  season: SeasonView | null;
  story: StoryView | null;
}

export interface ProgressView {
  /** The last session with its ayah kept inside the surah (stored data can be stale or bad). */
  session: ReadingSession | null;
  reading: ReadingView;
  /** Null with no session, and when the reading card itself continues it. */
  continueReading: ContinueView | null;
  journey: JourneyView;
  journal: JournalView;
}

type T = TodayCopy['today'];

/** `data.surahs` is in mushaf order from index 0, so surah n sits at n - 1. Always look one up through this. */
export function surahOf(data: Pick<TodayData, 'surahs'>, n: number): TodaySurah {
  const surah = data.surahs[n - 1] ?? data.surahs[0];
  if (!surah) throw new Error('Today needs the 114 surahs');
  return surah;
}

function minutesLabel(t: T, n: number): string {
  return n === 1 ? t.minuteOne : fill(t.minutes, { n });
}

const key = (p: VersePosition) => `${p.surah}:${p.ayah}`;

function rangeLabel(data: TodayData, t: T, start: VersePosition, end: VersePosition): string {
  if (start.surah === end.surah) {
    return fill(t.rangeSameSurah, {
      name: surahOf(data, start.surah).name,
      surah: start.surah,
      from: start.ayah,
      to: end.ayah,
    });
  }
  return fill(t.rangeAcross, {
    fromName: surahOf(data, start.surah).name,
    fromKey: key(start),
    toName: surahOf(data, end.surah).name,
    toKey: key(end),
  });
}

function goalLabel(t: T, goal: Goal | null): string {
  switch (goal?.kind) {
    case 'juz':
      return t.goalJuz;
    case 'months':
      return fill(t.goalMonths, { n: goal.months });
    case 'own':
      return t.goalOwn;
    default:
      // No goal reads as the board's default, a surah a day (the owner's call).
      return t.goalSurah;
  }
}

function isBefore(a: VersePosition, b: VersePosition): boolean {
  return a.surah === b.surah ? a.ayah < b.ayah : a.surah < b.surah;
}

/**
 * Whether the last session belongs to today's reading, so one button can say both "start" and
 * "continue" (D-160). Own pace has no end and already starts at the session.
 */
export function continuesPortion(portion: Portion, last: VersePosition | null): boolean {
  if (!last) return false;
  if (portion.kind === 'own') return true;
  return !isBefore(last, portion.start) && !isBefore(portion.end, last);
}

function readingView(
  data: TodayData,
  t: T,
  portion: Portion,
  goal: Goal | null,
  resume: VersePosition | null,
): ReadingView {
  const surah = surahOf(data, portion.start.surah);
  const common = {
    kicker: fill(t.readingKicker, { goal: goalLabel(t, goal) }),
    arabic: surah.nameArabic,
    hook: surah.line,
    storyHref: surah.hasStory ? storyHref(surah.number) : null,
    start: resume
      ? {
          label: fill(t.continueFromButton, { surah: surahOf(data, resume.surah).name, ayah: resume.ayah }),
          href: readerHref(resume.surah, resume.ayah),
        }
      : { label: t.startReadingButton, href: readerHref(portion.start.surah, portion.start.ayah) },
    goalLink: goal ? t.changeGoalLink : t.pickPaceLink,
  };
  switch (portion.kind) {
    case 'surah':
      return {
        ...common,
        title: surah.name,
        meta: fill(t.readingMeta, {
          meaning: surah.meaning,
          n: portion.ayahs,
          time: minutesLabel(t, portion.minutes),
        }),
      };
    case 'juz':
      return {
        ...common,
        title: fill(t.portionJuzTitle, { j: portion.juz, d: portion.day }),
        meta: fill(t.rangeMeta, {
          range: rangeLabel(data, t, portion.start, portion.end),
          sub: fill(t.portionJuzSub, { n: portion.ayahs }),
        }),
      };
    case 'months':
      return {
        ...common,
        title: fill(t.portionMonthsTitle, { n: portion.ayahs }),
        meta: fill(t.rangeMeta, {
          range: rangeLabel(data, t, portion.start, portion.end),
          sub: fill(t.portionMonthsSub, { time: minutesLabel(t, portion.minutes) }),
        }),
      };
    case 'own':
      return {
        ...common,
        title: t.portionOwnTitle,
        meta: fill(t.rangeMeta, {
          range: fill(t.rangeOne, { name: surah.name, key: key(portion.start) }),
          sub: t.portionOwnSub,
        }),
      };
  }
}

/** The parts of Today that depend only on the date: the season card and the story of the day. */
export function dayView(data: TodayData, t: T, now: Date, season: TodaySeason): DayView {
  const { content } = data;
  let seasonView: SeasonView | null = null;
  if (season.kind === 'ramadan') {
    const juz = data.juzs[season.night - 1];
    const first = juz?.ranges[0];
    const last = juz?.ranges.at(-1);
    if (first && last) {
      seasonView = {
        kicker: fill(season.preview ? t.ramadanKickerPreview : t.ramadanKicker, { year: season.year }),
        title: fill(t.ramadanTitle, { n: season.night }),
        text: fill(t.ramadanText, {
          n: season.night,
          from: `${surahOf(data, first.surah).name} ${first.surah}:${first.from}`,
          to: `${surahOf(data, last.surah).name} ${last.surah}:${last.to}`,
        }),
        action: { label: t.ramadanButton, href: readerHref(first.surah, first.from), main: true },
        link: null,
        juz: season.night,
      };
    }
  } else if (season.kind === 'friday') {
    const kahf = surahOf(data, content.fridaySurah);
    seasonView = {
      kicker: t.fridayKicker,
      title: t.fridayTitle,
      text: t.fridayText,
      action: { label: t.fridayButton, href: readerHref(kahf.number), main: true },
      link: kahf.hasStory ? { label: t.fridayLink, href: storyHref(kahf.number) } : null,
      juz: null,
    };
  } else if (season.kind === 'countdown') {
    const title =
      season.days === 0
        ? t.countdownToday
        : season.days === 1
          ? t.countdownDay
          : fill(t.countdownTitle, { n: season.days });
    seasonView = {
      kicker: fill(t.countdownKicker, {
        year: season.year,
        date: dayMonthLabel(season.start, content.dateLocale),
      }),
      title,
      text: t.countdownText,
      action: { label: t.countdownButton, href: readerHref(content.countdownSurah), main: false },
      link: null,
      juz: null,
    };
  }

  const n = storyOfDay(now, content.storyOfDay);
  const story = data.stories[n];
  let storyView: StoryView | null = null;
  if (story) {
    const title = fill(t.storyOfDayTitle, { name: surahOf(data, n).name, short: story.short });
    storyView = {
      // The board keeps the stage's first clause only.
      kicker: fill(t.storyOfDayKicker, {
        stage: story.stage.split(',')[0]?.trim() ?? story.stage,
        year: story.year,
      }),
      title,
      text: story.happening,
      href: storyHref(n),
      image: story.image,
    };
  }
  return { season: seasonView, story: storyView };
}

/** The parts of Today that depend on the reader's progress. */
export function progressView(
  data: TodayData,
  t: T,
  now: Date,
  progress: Progress,
  season: TodaySeason,
): ProgressView {
  const { read, goal, note } = progress;
  const stored = progress.last;
  const last =
    stored && stored.surah <= data.surahs.length
      ? { ...stored, ayah: Math.min(stored.ayah, surahOf(data, stored.surah).ayahs) }
      : null;
  const done = juzDone(read, data.juzs);
  const portion = todaysPortion({
    goal,
    read,
    last,
    date: now,
    ayahCounts: data.surahs.map((s) => s.ayahs),
    juzs: data.juzs,
    juzDone: done,
  });

  const resume = continuesPortion(portion, last) ? last : null;
  let continueReading: ContinueView | null = null;
  if (last && !resume) {
    const surah = surahOf(data, last.surah);
    const ayah = last.ayah;
    continueReading = {
      name:
        surah.meaning && surah.meaning !== surah.name
          ? fill(t.continueName, { name: surah.name, meaning: surah.meaning })
          : surah.name,
      arabic: surah.nameArabic,
      position: fill(t.continueKey, { a: ayah, total: surah.ayahs }),
      percent: Math.max(2, Math.round((ayah / surah.ayahs) * 100)),
      href: readerHref(surah.number, ayah),
    };
  }

  const card = journeyCard({
    read,
    order: data.revelationOrder,
    chapterOf: new Map(data.surahs.map((s) => [s.number, s.chapter])),
    season,
    juzDone: done,
  });
  let journey: JourneyView;
  if (card.kind === 'ramadan') {
    const first = data.juzs[card.night - 1]?.ranges[0];
    journey = {
      kicker: t.journeyRamadanKicker,
      line: fill(t.journeyRamadanLine, { n: card.night }),
      meta: first
        ? fill(t.journeyRamadanMeta, {
            n: card.night,
            surah: surahOf(data, first.surah).name,
            key: `${first.surah}:${first.from}`,
          })
        : '',
      link: t.journeyRamadanLink,
      href: data.content.links.journey,
      image: data.seasonImage,
      road: card.road,
      dense: true,
    };
  } else {
    const chapter = data.chapters.find((c) => c.id === card.chapter) ?? data.chapters[0];
    journey = {
      kicker: t.journeyKicker,
      line: card.started
        ? fill(t.journeyNextSurah, { surah: surahOf(data, card.surah).name })
        : t.journeyFirstStop,
      meta: fill(t.journeyMetaChapter, {
        id: card.chapter,
        title: chapter?.title ?? '',
        i: card.stop,
        n: card.stops,
      }),
      link: t.journeyLink,
      href: data.content.links.journey,
      image: chapter?.scene ?? data.seasonImage,
      road: card.road,
      dense: false,
    };
  }

  const noteAt = note ? parseVerseKey(note.key) : null;
  const promptSurah = last?.surah ?? data.content.reflectSurah;
  const journal: JournalView = {
    note:
      note && noteAt
        ? {
            meta: fill(t.journalMeta, {
              surah: surahOf(data, noteAt.surah).name,
              date: dayMonthLabel(new Date(note.updatedAt), data.content.dateLocale),
            }),
            text: note.text,
          }
        : null,
    prompt: fill(t.reflectPrompt, { surah: surahOf(data, promptSurah).name }),
    // At the note's verse, else where they stopped, else the prompt's surah.
    href: noteAt
      ? readerHref(noteAt.surah, noteAt.from)
      : last
        ? readerHref(last.surah, last.ayah)
        : readerHref(promptSurah),
    privacy: data.signIn ? t.journalPrivacyNote : t.journalPrivacyLocal,
  };

  return {
    session: last,
    reading: readingView(data, t, portion, goal, resume),
    continueReading,
    journey,
    journal,
  };
}
