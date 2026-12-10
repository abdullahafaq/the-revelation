import type { ChapterSurahs } from './chapter.ts';

type Read = Readonly<Record<number, string>>;

const STOPS = 114;

/** The first surah of the revelation order not yet read; null once every one is. */
export function nextUnread(read: Read, order: readonly number[]): number | null {
  return order.find((surah) => !read[surah]) ?? null;
}

/** The stops the road shows: `size` of them around the next one (the board's window rule), as surah numbers. */
export function roadWindow(order: readonly number[], next: number | null, size: 5 | 8): number[] {
  const index = next === null ? STOPS - 1 : Math.max(0, order.indexOf(next));
  const start = Math.max(0, Math.min(index - (size === 5 ? 2 : 3), STOPS - size));
  return order.slice(start, start + size);
}

export interface RoadStop {
  surah: number;
  read: boolean;
  current: boolean;
}

export function roadStops(window: readonly number[], read: Read, next: number | null): RoadStop[] {
  return window.map((surah) => ({ surah, read: Boolean(read[surah]), current: surah === next }));
}

/** The ayahs of every read surah; `ayahCounts` is indexed by surah number minus one. */
export function ayahsRead(read: Read, ayahCounts: readonly number[]): number {
  return Object.keys(read).reduce((sum, surah) => sum + (ayahCounts[Number(surah) - 1] ?? 0), 0);
}

/** A length in minutes as whole hours and the minutes left over. */
export function splitMinutes(total: number): { hours: number; minutes: number } {
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** A share of a total as 0 to 100; an empty total is 0. */
export function percent(part: number, total: number): number {
  return total > 0 ? Math.min(100, (part / total) * 100) : 0;
}

export interface ChapterProgress {
  number: number;
  title: string;
  read: number;
  total: number;
  /** Holds the next stop of the road. */
  current: boolean;
}

export function chapterProgress(
  chapters: readonly ChapterSurahs[],
  read: Read,
  next: number | null,
): ChapterProgress[] {
  return chapters.map((chapter, index) => ({
    number: index + 1,
    title: chapter.title,
    read: chapter.surahs.filter((surah) => read[surah]).length,
    total: chapter.surahs.length,
    current: next !== null && chapter.surahs.includes(next),
  }));
}

export interface Balance {
  makkan: number;
  madani: number;
  /** Null before anything is read. */
  lean: 'makkan' | 'madani' | 'even' | null;
}

/** Makkan and Madani read so far, and which the reading leans to (the board's 1.5 times rule). */
export function balance(read: Read, madaniSurahs: ReadonlySet<number>): Balance {
  const surahs = Object.keys(read).map(Number);
  const madani = surahs.filter((surah) => madaniSurahs.has(surah)).length;
  const makkan = surahs.length - madani;
  if (surahs.length === 0) return { makkan, madani, lean: null };
  const lean = makkan >= madani * 1.5 ? 'makkan' : madani >= makkan * 1.5 ? 'madani' : 'even';
  return { makkan, madani, lean };
}

export interface WeekBar {
  /** The reader's local calendar day, `YYYY-MM-DD`. */
  date: string;
  /** Surahs marked read that day. */
  count: number;
  today: boolean;
  future: boolean;
  /** 0 (Sunday) to 6, for the day's letter. */
  weekday: number;
}

/** The reader's own calendar day of a time, `YYYY-MM-DD`, never UTC's. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Monday to Wednesday show the last 7 days; later in the week, this week from Monday (the board). */
export function isRollingWeek(now: Date): boolean {
  return (now.getDay() + 6) % 7 < 3;
}

/**
 * Seven local days of surahs read: the last 7 ending today early in the week (Monday to Wednesday),
 * else this week from Monday (the board). Days are the reader's own, never UTC.
 */
export function weekBars(read: Read, now: Date): WeekBar[] {
  const counts = new Map<string, number>();
  for (const time of Object.values(read)) {
    const at = new Date(time);
    if (Number.isNaN(at.getTime())) continue;
    const day = localDay(at);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const back = isRollingWeek(now) ? 6 : (now.getDay() + 6) % 7;
  const today = localDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i);
    const date = localDay(day);
    return {
      date,
      count: counts.get(date) ?? 0,
      today: date === today,
      future: date > today,
      weekday: day.getDay(),
    };
  });
}
