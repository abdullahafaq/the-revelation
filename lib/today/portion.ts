import type { Goal, ReadingSession } from '../progress/types.ts';
import type { JuzMeta } from '../quran/meta.ts';

export interface VersePosition {
  surah: number;
  ayah: number;
}

interface Span {
  start: VersePosition;
  end: VersePosition;
  ayahs: number;
}

/** Today's reading (the board's rvPortion). `start` is where "Start reading" opens. */
export type Portion =
  | ({ kind: 'surah'; minutes: number } & Span)
  | ({ kind: 'juz'; juz: number; day: number } & Span)
  | ({ kind: 'months'; minutes: number } & Span)
  | { kind: 'own'; start: VersePosition };

export interface PortionInput {
  goal: Goal | null;
  read: Readonly<Record<number, string>>;
  last: ReadingSession | null;
  date: Date;
  /** Ayahs per surah, index 0 = Al-Fatihah. */
  ayahCounts: readonly number[];
  juzs: readonly JuzMeta[];
  juzDone: ReadonlySet<number>;
}

const MINUTES_PER_AYAH = 0.25;
const MONTH_DAYS = 30;
const WEEK = 7;

/** Ayah positions counted across the whole mushaf, 0-based, so a portion can cross surahs. */
function flat(counts: readonly number[]) {
  const before = [0];
  for (const n of counts) before.push((before.at(-1) ?? 0) + n);
  const total = before.at(-1) ?? 0;
  return {
    total,
    index: (p: VersePosition) => (before[p.surah - 1] ?? 0) + p.ayah - 1,
    position: (index: number): VersePosition => {
      const i = Math.max(0, Math.min(total - 1, index));
      let surah = 1;
      while ((before[surah] ?? total) <= i) surah++;
      return { surah, ayah: i - (before[surah - 1] ?? 0) + 1 };
    },
  };
}

function firstUnread(read: PortionInput['read'], surahs: number): number {
  for (let n = 1; n <= surahs; n++) if (!read[n]) return n;
  return 1;
}

export function todaysPortion(input: PortionInput): Portion {
  const { goal, read, last, date, ayahCounts, juzs, juzDone } = input;
  const mushaf = flat(ayahCounts);
  const span = (from: number, to: number): Span => ({
    start: mushaf.position(from),
    end: mushaf.position(to),
    ayahs: to - from + 1,
  });

  switch (goal?.kind) {
    case 'juz': {
      const juz = juzs.find((j) => !juzDone.has(j.number)) ?? juzs[0];
      const first = juz?.ranges[0];
      const lastRange = juz?.ranges.at(-1);
      if (!juz || !first || !lastRange) break;
      const from = mushaf.index({ surah: first.surah, ayah: first.from });
      const to = mushaf.index({ surah: lastRange.surah, ayah: lastRange.to });
      // Saturday is the first of the juz's seven days and Friday the last, as on the board.
      const dayIndex = (date.getDay() + 1) % WEEK;
      const per = Math.ceil((to - from + 1) / WEEK);
      const start = Math.min(to, from + dayIndex * per);
      return {
        kind: 'juz',
        juz: juz.number,
        day: dayIndex + 1,
        ...span(start, Math.min(to, start + per - 1)),
      };
    }
    case 'months': {
      const daily = Math.ceil(mushaf.total / (goal.months * MONTH_DAYS));
      const start = mushaf.index({ surah: firstUnread(read, ayahCounts.length), ayah: 1 });
      return {
        kind: 'months',
        minutes: Math.max(5, Math.round(daily * MINUTES_PER_AYAH)),
        ...span(start, Math.min(mushaf.total - 1, start + daily - 1)),
      };
    }
    case 'own': {
      if (last && last.surah <= ayahCounts.length) {
        const count = ayahCounts[last.surah - 1] ?? 1;
        return { kind: 'own', start: { surah: last.surah, ayah: Math.min(last.ayah, count) } };
      }
      return { kind: 'own', start: { surah: firstUnread(read, ayahCounts.length), ayah: 1 } };
    }
    default:
      break;
  }
  // No goal reads like "a surah a day", the board's default.
  const surah = firstUnread(read, ayahCounts.length);
  const count = ayahCounts[surah - 1] ?? 1;
  const start = mushaf.index({ surah, ayah: 1 });
  return {
    kind: 'surah',
    minutes: Math.max(1, Math.round(count * MINUTES_PER_AYAH)),
    ...span(start, start + count - 1),
  };
}

/** Juz whose every surah is marked read: what Today knows of juz progress until a per-juz record exists. */
export function juzDone(read: Readonly<Record<number, string>>, juzs: readonly JuzMeta[]): Set<number> {
  return new Set(juzs.filter((j) => j.ranges.every((r) => read[r.surah])).map((j) => j.number));
}
