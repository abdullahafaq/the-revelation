import type { TodayContent } from '../content/schemas.ts';

export type PeriodId = TodayContent['periods'][number]['id'];

type Slot = { from: string };

function minutesOf(clock: string): number {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return h * 60 + m;
}

/**
 * The slot whose `from` is the latest at or before `minutes` past local midnight. Slots are in
 * time order (content:check); before the first one, the last slot is still running from last night.
 */
export function pickAt<T extends Slot>(slots: readonly T[], minutes: number): T | undefined {
  let picked = slots.at(-1);
  for (const slot of slots) if (minutesOf(slot.from) <= minutes) picked = slot;
  return picked;
}

export interface TodayClock {
  period: PeriodId;
  /** Index into `greetings`. */
  greeting: number;
}

interface ClockContent {
  periods: readonly { id: PeriodId; from: string }[];
  greetings: readonly Slot[];
}

/**
 * The hero's period and greeting at `date` (local time). A previewed period also takes the
 * greeting from its own start, so ?preview=day always says good morning, as the board does.
 */
export function todayClock(date: Date, content: ClockContent, previewPeriod?: PeriodId): TodayClock {
  const previewed = previewPeriod ? content.periods.find((p) => p.id === previewPeriod) : undefined;
  const minutes = previewed ? minutesOf(previewed.from) : date.getHours() * 60 + date.getMinutes();
  const period = previewed ?? pickAt(content.periods, minutes);
  const greeting = pickAt(content.greetings, minutes);
  // The schema requires at least one of each; these fallbacks only satisfy the type checker.
  return { period: period?.id ?? 'night', greeting: greeting ? content.greetings.indexOf(greeting) : 0 };
}
