import { z } from 'zod';
import { localDay } from '../profile/overview.ts';

/** On this device only: the last passage practised, how the reader likes to practise, and the days. */
export const PRACTISE_LAST_KEY = 'rv:v1:practise-last';
export const PRACTISE_PREFS_KEY = 'rv:v1:practise-prefs';
export const PRACTISE_DAYS_KEY = 'rv:v1:practise-days';

export type PractiseMethod = 'memory' | 'learn' | 'test';

const passageSchema = z
  .array(
    z.object({
      surah: z.int().min(1).max(114),
      fromAyah: z.int().positive(),
      toAyah: z.int().positive(),
    }),
  )
  .min(1);

const lastSchema = z.object({
  passage: passageSchema.readonly(),
  method: z.enum(['memory', 'learn', 'test']),
  /** The furthest ayah reached, counted from 1 through the passage. */
  reached: z.int().positive(),
  /** Whether it was recited to its end. */
  done: z.boolean(),
});

export type LastPractice = z.infer<typeof lastSchema>;

const prefsSchema = z.object({
  visibility: z.enum(['hide', 'first', 'show']).catch('hide'),
  repeats: z.union([z.literal(1), z.literal(3), z.literal(5)]).catch(3),
  hideTranslation: z.boolean().catch(false),
});

export type PractisePrefs = z.infer<typeof prefsSchema>;

export const DEFAULT_PRACTISE_PREFS: PractisePrefs = {
  visibility: 'hide',
  repeats: 3,
  hideTranslation: false,
};

function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function read(storage: Storage | null, key: string): unknown {
  try {
    return JSON.parse(storage?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(storage: Storage | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the choice lasts for this visit.
  }
}

export function readLastPractice(storage = browserStorage()): LastPractice | null {
  const raw = read(storage, PRACTISE_LAST_KEY);
  const parsed = lastSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  // Before D-170's redesign only the passage was kept.
  const passage = passageSchema.safeParse(raw);
  return passage.success ? { passage: passage.data, method: 'memory', reached: 1, done: false } : null;
}

export function writeLastPractice(last: LastPractice, storage = browserStorage()): void {
  write(storage, PRACTISE_LAST_KEY, last);
}

export function readPractisePrefs(storage = browserStorage()): PractisePrefs {
  const parsed = prefsSchema.safeParse(read(storage, PRACTISE_PREFS_KEY));
  return parsed.success ? parsed.data : DEFAULT_PRACTISE_PREFS;
}

export function writePractisePrefs(prefs: PractisePrefs, storage = browserStorage()): void {
  write(storage, PRACTISE_PREFS_KEY, prefs);
}

/** Verses recited on each day practised, by the device's own date. */
export type PractiseDays = Readonly<Record<string, number>>;

const daysSchema = z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.int().min(0));
const DAYS_KEPT = 60;

export function readPractiseDays(storage = browserStorage()): PractiseDays {
  const parsed = daysSchema.safeParse(read(storage, PRACTISE_DAYS_KEY));
  return parsed.success ? parsed.data : {};
}

export function addPractiseDay(verses: number, now = new Date(), storage = browserStorage()): PractiseDays {
  const days = readPractiseDays(storage);
  const today = localDay(now);
  const next = Object.fromEntries(
    Object.entries({ ...days, [today]: (days[today] ?? 0) + verses })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-DAYS_KEPT),
  );
  write(storage, PRACTISE_DAYS_KEY, next);
  return next;
}

/** This week, Monday first: which days were practised, and the verses recited in all. */
export function practiseWeek(days: PractiseDays, now = new Date()): { practised: boolean[]; verses: number } {
  const sinceMonday = (now.getDay() + 6) % 7;
  const week = Array.from(
    { length: 7 },
    (_, i) => days[localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday + i))],
  );
  return {
    practised: week.map((verses) => verses !== undefined),
    verses: week.reduce<number>((sum, verses) => sum + (verses ?? 0), 0),
  };
}
