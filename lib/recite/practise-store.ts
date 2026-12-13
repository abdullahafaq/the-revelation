import { z } from 'zod';
import type { Passage } from './passage.ts';

/** On this device only: the last passage practised, and how the reader likes to practise. */
export const PRACTISE_LAST_KEY = 'rv:v1:practise-last';
export const PRACTISE_PREFS_KEY = 'rv:v1:practise-prefs';

const passageSchema = z
  .array(
    z.object({
      surah: z.int().min(1).max(114),
      fromAyah: z.int().positive(),
      toAyah: z.int().positive(),
    }),
  )
  .min(1);

const prefsSchema = z.object({
  method: z.enum(['memory', 'learn', 'test']).catch('memory'),
  visibility: z.enum(['hide', 'first', 'show']).catch('hide'),
  repeats: z.union([z.literal(1), z.literal(3), z.literal(5)]).catch(3),
  hideTranslation: z.boolean().catch(false),
});

export type PractisePrefs = z.infer<typeof prefsSchema>;
export type PractiseMethod = PractisePrefs['method'];

export const DEFAULT_PRACTISE_PREFS: PractisePrefs = {
  method: 'memory',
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

export function readLastPassage(storage = browserStorage()): Passage | null {
  const parsed = passageSchema.safeParse(read(storage, PRACTISE_LAST_KEY));
  return parsed.success ? parsed.data : null;
}

export function writeLastPassage(passage: Passage, storage = browserStorage()): void {
  write(storage, PRACTISE_LAST_KEY, passage);
}

export function readPractisePrefs(storage = browserStorage()): PractisePrefs {
  const parsed = prefsSchema.safeParse(read(storage, PRACTISE_PREFS_KEY));
  return parsed.success ? parsed.data : DEFAULT_PRACTISE_PREFS;
}

export function writePractisePrefs(prefs: PractisePrefs, storage = browserStorage()): void {
  write(storage, PRACTISE_PREFS_KEY, prefs);
}
