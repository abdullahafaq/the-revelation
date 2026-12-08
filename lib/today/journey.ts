import type { TodaySeason } from './season.ts';

export interface JourneyStop {
  done: boolean;
  current: boolean;
}

export type JourneyCard =
  | {
      kind: 'revelation';
      /** The next unread surah in revelation order (the last one once all are read). */
      surah: number;
      /** Whether anything is read yet: the board's "Your first stop is waiting." */
      started: boolean;
      chapter: number;
      /** 1-based stop of `surah` within its chapter, and the chapter's number of stops. */
      stop: number;
      stops: number;
      /** Up to five stops around the current one, for the mini road. */
      road: JourneyStop[];
    }
  | { kind: 'ramadan'; night: number; road: JourneyStop[] };

const WINDOW = 5;
const NIGHTS = 30;

export interface JourneyInput {
  read: Readonly<Record<number, string>>;
  /** Surahs in revelation order. */
  order: readonly number[];
  /** Surah → its chapter of the story (content/surahs/*.json `chapter`). */
  chapterOf: ReadonlyMap<number, number>;
  season: TodaySeason;
  juzDone: ReadonlySet<number>;
}

export function journeyCard({ read, order, chapterOf, season, juzDone }: JourneyInput): JourneyCard {
  if (season.kind === 'ramadan') {
    const road = Array.from({ length: NIGHTS }, (_, i) => ({
      done: juzDone.has(i + 1) && i + 1 !== season.night,
      current: i + 1 === season.night,
    }));
    return { kind: 'ramadan', night: season.night, road };
  }
  const surah = order.find((n) => !read[n]) ?? order.at(-1) ?? 1;
  const chapter = chapterOf.get(surah) ?? 1;
  const list = order.filter((n) => chapterOf.get(n) === chapter);
  const index = Math.max(0, list.indexOf(surah));
  const from = Math.max(0, Math.min(list.length - WINDOW, index - 1));
  const road = list.slice(from, from + WINDOW).map((n) => ({ done: Boolean(read[n]), current: n === surah }));
  return {
    kind: 'revelation',
    surah,
    started: Object.keys(read).length > 0,
    chapter,
    stop: index + 1,
    stops: list.length,
    road,
  };
}
