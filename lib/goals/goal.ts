import type { Goal } from '../progress/types.ts';

export interface GoalProgress {
  ratio: number;
  kind: Goal['kind'];
  doneToday?: boolean;
  read?: number;
  monthsLeft?: number;
  onTrack?: boolean;
  daysThisWeek?: number;
}

const SURAH_COUNT = 114;
const MONTH_MS = 30.44 * 24 * 60 * 60 * 1000;

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Local calendar days, Monday to `now`, with at least one surah read. */
function daysReadThisWeek(read: Record<number, string>, now: Date): number {
  const sinceMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday);
  const days = new Set<string>();
  for (const iso of Object.values(read)) {
    const at = new Date(iso);
    if (at >= monday && at <= now) days.add(dayKey(at));
  }
  return days.size;
}

export function goalProgress(goal: Goal, read: Record<number, string>, now: Date): GoalProgress {
  switch (goal.kind) {
    case 'surah': {
      const today = dayKey(now);
      const doneToday = Object.values(read).some((iso) => dayKey(new Date(iso)) === today);
      return { kind: 'surah', ratio: doneToday ? 1 : 0, doneToday };
    }
    case 'juz': {
      const daysThisWeek = daysReadThisWeek(read, now);
      return { kind: 'juz', ratio: daysThisWeek / 7, daysThisWeek };
    }
    case 'months': {
      const elapsed = (now.getTime() - new Date(goal.createdAt).getTime()) / MONTH_MS;
      const count = Object.keys(read).length;
      const want = SURAH_COUNT * Math.min(1, elapsed / goal.months);
      return {
        kind: 'months',
        ratio: count / SURAH_COUNT,
        read: count,
        monthsLeft: Math.max(0, Math.ceil(goal.months - elapsed)),
        // One surah of slack so reading today's surah late doesn't flip the label.
        onTrack: count + 1 >= want,
      };
    }
    case 'own':
      return { kind: 'own', ratio: 0 };
  }
}
