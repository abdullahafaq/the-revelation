import { z } from 'zod';
import { parseVerseKey, SURAH_COUNT } from '@/lib/quran/verse-key';
import { clearWelcomed } from '../onboarding/welcomed.ts';
import { MUSHAF_BACKDROP_KEY } from '../recite/mushaf-backdrop.ts';
import { MUSHAF_LAST_PAGE_KEY } from '../recite/mushaf-page-store.ts';
import { PRACTICE_LOG_KEY } from '../recite/practice-log.ts';
import { PRACTISE_DAYS_KEY, PRACTISE_LAST_KEY, PRACTISE_PREFS_KEY } from '../recite/practise-store.ts';
import { PROGRESS_KEYS } from './keys.ts';
import type { Goal, Note, ProgressStore, ReaderPrefs, ReadingSession } from './types.ts';

type KeyName = keyof typeof PROGRESS_KEYS;

export const DEFAULT_PREFS: ReaderPrefs = {
  theme: 'ivory',
  arabicSize: 34,
  translationSize: 18,
  reciterId: null,
  translationId: null,
  wordByWord: false,
  mode: 'verse',
  readingTab: 'arabic',
  roadOrder: 'rev',
  followAlong: false,
  ambientBackground: 'painting',
  ambientBackdrop: 'veil',
  ambientScene: 'surah',
  ambientTranslation: true,
  ambientClock: false,
  ambientAround: false,
  ambientBrightness: 100,
  ambientZoom: 100,
  ambientRest: 0,
};

/** The sizes a reader can pick, in px: the reader's Aa panel and Profile's Settings both offer these. */
export const PREF_LIMITS = {
  arabicSize: { min: 26, max: 48, step: 2 },
  translationSize: { min: 15, max: 26, step: 1 },
  ambientBrightness: { min: 30, max: 100, step: 5 },
  ambientZoom: { min: 50, max: 200, step: 10 },
} as const;

const ARABIC_SIZE = PREF_LIMITS.arabicSize;
const TRANSLATION_SIZE = PREF_LIMITS.translationSize;
const BRIGHTNESS = PREF_LIMITS.ambientBrightness;
const ZOOM = PREF_LIMITS.ambientZoom;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Each field falls back on its own, so one bad value doesn't reset the reader's other choices.
// The pre-paint theme script reads this key raw, so it stays a plain object with these names.
const prefsSchema = z.object({
  theme: z.enum(['ivory', 'night']).catch(DEFAULT_PREFS.theme),
  arabicSize: z
    .number()
    .finite()
    .catch(DEFAULT_PREFS.arabicSize)
    .transform((n) =>
      clamp(Math.round(n / ARABIC_SIZE.step) * ARABIC_SIZE.step, ARABIC_SIZE.min, ARABIC_SIZE.max),
    ),
  translationSize: z
    .number()
    .finite()
    .catch(DEFAULT_PREFS.translationSize)
    .transform((n) => clamp(Math.round(n), TRANSLATION_SIZE.min, TRANSLATION_SIZE.max)),
  reciterId: z.number().int().positive().nullable().catch(null),
  translationId: z.number().int().positive().nullable().catch(null),
  wordByWord: z.boolean().catch(DEFAULT_PREFS.wordByWord),
  mode: z.enum(['verse', 'reading']).catch(DEFAULT_PREFS.mode),
  readingTab: z.enum(['arabic', 'translation']).catch(DEFAULT_PREFS.readingTab),
  roadOrder: z.enum(['rev', 'juz']).catch(DEFAULT_PREFS.roadOrder),
  followAlong: z.boolean().catch(DEFAULT_PREFS.followAlong),
  ambientBackground: z.enum(['painting', 'plain']).catch(DEFAULT_PREFS.ambientBackground),
  ambientBackdrop: z.enum(['veil', 'blur', 'clear']).catch(DEFAULT_PREFS.ambientBackdrop),
  ambientScene: z.string().max(40).catch(DEFAULT_PREFS.ambientScene),
  ambientTranslation: z.boolean().catch(DEFAULT_PREFS.ambientTranslation),
  ambientClock: z.boolean().catch(DEFAULT_PREFS.ambientClock),
  ambientAround: z.boolean().catch(DEFAULT_PREFS.ambientAround),
  ambientBrightness: z
    .number()
    .finite()
    .catch(DEFAULT_PREFS.ambientBrightness)
    .transform((n) => clamp(Math.round(n), BRIGHTNESS.min, BRIGHTNESS.max)),
  ambientZoom: z
    .number()
    .finite()
    .catch(DEFAULT_PREFS.ambientZoom)
    .transform((n) => clamp(Math.round(n / ZOOM.step) * ZOOM.step, ZOOM.min, ZOOM.max)),
  ambientRest: z.union([z.literal(0), z.literal(2), z.literal(5)]).catch(DEFAULT_PREFS.ambientRest),
});

const verseKey = z.string().refine((key) => parseVerseKey(key) !== null);
const surahNumber = z.number().int().min(1).max(SURAH_COUNT);
const ayahNumber = z.number().int().min(1);
const JUZ_COUNT = 30;
const juzNumber = z.number().int().min(1).max(JUZ_COUNT);
// Strict, so `new Date(value)` is always valid wherever the UI reads these times.
const isoTime = z.iso.datetime();

const sessionSchema = z.object({ surah: surahNumber, ayah: z.number().int().min(1), at: isoTime });
const noteSchema = z.object({ key: verseKey, text: z.string().min(1), updatedAt: isoTime });
const goalSchema = z.intersection(
  z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('surah') }),
    z.object({ kind: z.literal('juz') }),
    z.object({ kind: z.literal('months'), months: z.number().int().min(1).max(120) }),
    z.object({ kind: z.literal('own') }),
  ]),
  z.object({ createdAt: isoTime }),
);

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

/** Whether the key is gone from storage (no storage holds nothing). */
function removeRaw(storage: Storage | null, key: string): boolean {
  try {
    storage?.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** What Recite keeps on this device, outside the progress store. */
const RECITE_KEYS = [
  PRACTICE_LOG_KEY,
  PRACTISE_LAST_KEY,
  PRACTISE_PREFS_KEY,
  PRACTISE_DAYS_KEY,
  MUSHAF_LAST_PAGE_KEY,
  MUSHAF_BACKDROP_KEY,
];

/** Forgets what this device holds of the reader's progress; sync, account and consent keys stay. */
export function clearDeviceProgress(storage: Storage | null): void {
  for (const key of [...Object.values(PROGRESS_KEYS), ...RECITE_KEYS]) removeRaw(storage, key);
}

type StorageSource = Storage | null | (() => Storage | null);

function storageOf(source: StorageSource): () => Storage | null {
  return typeof source === 'function' ? source : () => source;
}

/**
 * Clears this device's progress (and its welcome) and hands back a new store to read it through: the old store's
 * values held in memory (when storage refused them) go with it, which clearing storage alone can't reach.
 */
export function forgetDevice(source: StorageSource): ProgressStore {
  const storage = storageOf(source)();
  clearDeviceProgress(storage);
  // A fresh device is welcomed again: the landing page's buttons offer /welcome once more (D-102).
  clearWelcomed(storage);
  return createLocalStore(source);
}

/**
 * A getter is looked up on every call, so a store created before `window` exists (server render,
 * before children's effects) still reaches localStorage as soon as it is there.
 */
export function createLocalStore(source: StorageSource): ProgressStore {
  const getStorage = storageOf(source);

  // Holds a value only when storage couldn't take it (private mode, quota), so the session still
  // works; null marks a removal storage refused, so the old value doesn't come back this session.
  const fallback = new Map<string, string | null>();

  function readRaw(key: string): string | null {
    if (fallback.has(key)) return fallback.get(key) ?? null;
    try {
      return getStorage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  function writeRaw(key: string, value: string): void {
    try {
      const storage = getStorage();
      if (!storage) throw new Error('no storage');
      storage.setItem(key, value);
      fallback.delete(key);
    } catch {
      fallback.set(key, value);
    }
  }

  function parseRaw(name: KeyName): unknown {
    const raw = readRaw(PROGRESS_KEYS[name]);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  }

  function load<S extends z.ZodType>(name: KeyName, schema: S, empty: z.output<S>): z.output<S> {
    const parsed = schema.safeParse(parseRaw(name));
    return parsed.success ? parsed.data : empty;
  }

  // Collections are read entry by entry so one bad entry never costs the reader the rest.
  function loadItems<S extends z.ZodType>(name: KeyName, item: S): z.output<S>[] {
    const raw = parseRaw(name);
    if (!Array.isArray(raw)) return [];
    return unique(
      raw.flatMap((entry) => {
        const parsed = item.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      }),
    );
  }

  function loadEntries<S extends z.ZodType>(name: KeyName, value: S): [string, z.output<S>][] {
    const raw = parseRaw(name);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return [];
    return Object.entries(raw).flatMap(([key, entry]) => {
      const parsed = value.safeParse(entry);
      return parsed.success ? [[key, parsed.data] as [string, z.output<S>]] : [];
    });
  }

  function save(name: KeyName, value: unknown): void {
    writeRaw(PROGRESS_KEYS[name], JSON.stringify(value));
  }

  const loadBookmarks = () => loadItems('bookmarks', verseKey);
  const loadNotes = () =>
    Object.fromEntries(loadEntries('notes', noteSchema).filter(([key, note]) => key === note.key));
  const loadRead = () =>
    Object.fromEntries(
      loadEntries('read', isoTime).filter(([key]) => surahNumber.safeParse(Number(key)).success),
    );
  const loadJuz = () =>
    Object.fromEntries(
      loadEntries('juz', isoTime).filter(([key]) => juzNumber.safeParse(Number(key)).success),
    );
  const loadMoments = () => loadItems('moments', surahNumber);
  const loadSurahPositions = () =>
    Object.fromEntries(
      loadEntries('surahPositions', ayahNumber).filter(([key]) => surahNumber.safeParse(Number(key)).success),
    );
  const loadPrefs = (): ReaderPrefs => load('prefs', prefsSchema, DEFAULT_PREFS);

  return {
    async getBookmarks() {
      return loadBookmarks();
    },
    async setBookmark(key, bookmarked) {
      if (!verseKey.safeParse(key).success) return false;
      const current = loadBookmarks();
      if (current.includes(key) === bookmarked) return bookmarked;
      save('bookmarks', bookmarked ? [...current, key] : current.filter((k) => k !== key));
      return bookmarked;
    },
    async getLastSession() {
      return load<z.ZodType<ReadingSession | null>>('session', sessionSchema, null);
    },
    async saveSession(session) {
      const parsed = sessionSchema.safeParse(session);
      if (parsed.success) save('session', parsed.data);
    },
    async getNote(key) {
      return loadNotes()[key] ?? null;
    },
    async getLatestNote() {
      const position = (key: string) => {
        const range = parseVerseKey(key);
        return range ? range.surah * 1000 + range.from : 0;
      };
      const notes = Object.values(loadNotes()).sort(
        (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || position(b.key) - position(a.key),
      );
      return notes[0] ?? null;
    },
    async getAllNotes() {
      return Object.values(loadNotes());
    },
    async saveNote(key, text) {
      const note: Note = { key, text, updatedAt: new Date().toISOString() };
      // Invalid input saves nothing and hands back what is stored (or the unsaved note if nothing is).
      if (!noteSchema.safeParse(note).success) return loadNotes()[key] ?? note;
      save('notes', { ...loadNotes(), [key]: note });
      return note;
    },
    async deleteNote(key) {
      const { [key]: _removed, ...rest } = loadNotes();
      save('notes', rest);
    },
    async getReadSurahs() {
      return Object.fromEntries(Object.entries(loadRead()).map(([key, at]) => [Number(key), at]));
    },
    async markSurahRead(surah) {
      if (!surahNumber.safeParse(surah).success) return;
      save('read', { ...loadRead(), [surah]: new Date().toISOString() });
    },
    async unmarkSurahRead(surah) {
      const { [String(surah)]: _removed, ...rest } = loadRead();
      save('read', rest);
    },
    async getGoal() {
      return load<z.ZodType<Goal | null>>('goal', goalSchema, null);
    },
    async setGoal(goal) {
      if (goal === null) {
        if (removeRaw(getStorage(), PROGRESS_KEYS.goal)) fallback.delete(PROGRESS_KEYS.goal);
        else fallback.set(PROGRESS_KEYS.goal, null);
        return;
      }
      const parsed = goalSchema.safeParse(goal);
      if (parsed.success) save('goal', parsed.data);
    },
    async getReadJuz() {
      return Object.fromEntries(Object.entries(loadJuz()).map(([key, at]) => [Number(key), at]));
    },
    async markJuzRead(juz) {
      if (!juzNumber.safeParse(juz).success) return;
      save('juz', { ...loadJuz(), [juz]: new Date().toISOString() });
    },
    async unmarkJuzRead(juz) {
      const { [String(juz)]: _removed, ...rest } = loadJuz();
      save('juz', rest);
    },
    async getPrefs() {
      return loadPrefs();
    },
    async setPrefs(patch) {
      const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
      const next = prefsSchema.parse({ ...loadPrefs(), ...defined });
      save('prefs', next);
      return next;
    },
    async getSeenMoments() {
      return loadMoments();
    },
    async markMomentSeen(surah) {
      if (!surahNumber.safeParse(surah).success) return;
      save('moments', unique([...loadMoments(), surah]));
    },
    async getSurahPositions() {
      return Object.fromEntries(
        Object.entries(loadSurahPositions()).map(([key, ayah]) => [Number(key), ayah]),
      );
    },
    async saveSurahPosition(surah, ayah) {
      if (!surahNumber.safeParse(surah).success || !ayahNumber.safeParse(ayah).success) return;
      save('surahPositions', { ...loadSurahPositions(), [surah]: ayah });
    },
  };
}
