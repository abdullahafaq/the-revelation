import { z } from 'zod';
import { parseVerseKey, SURAH_COUNT } from '@/lib/quran/verse-key';
import type { Goal, Note, ProgressStore, ReaderPrefs, ReadingSession } from './types.ts';

export const PROGRESS_KEYS = {
  prefs: 'rv:v1:prefs',
  bookmarks: 'rv:v1:bookmarks',
  session: 'rv:v1:session',
  notes: 'rv:v1:notes',
  read: 'rv:v1:read',
  goal: 'rv:v1:goal',
  moments: 'rv:v1:moments',
} as const;

type KeyName = keyof typeof PROGRESS_KEYS;

export const DEFAULT_PREFS: ReaderPrefs = {
  theme: 'ivory',
  arabicSize: 34,
  translationSize: 18,
  reciterId: null,
  wordByWord: false,
  mode: 'verse',
  readingTab: 'arabic',
};

const ARABIC_SIZE = { min: 26, max: 48, step: 2 };
const TRANSLATION_SIZE = { min: 15, max: 26 };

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
  wordByWord: z.boolean().catch(DEFAULT_PREFS.wordByWord),
  mode: z.enum(['verse', 'reading']).catch(DEFAULT_PREFS.mode),
  readingTab: z.enum(['arabic', 'translation']).catch(DEFAULT_PREFS.readingTab),
});

const verseKey = z.string().refine((key) => parseVerseKey(key) !== null);
const surahNumber = z.number().int().min(1).max(SURAH_COUNT);
const isoTime = z.string().min(1);

const bookmarksSchema = z.array(verseKey);
const sessionSchema = z.object({ surah: surahNumber, ayah: z.number().int().min(1), at: isoTime });
const noteSchema = z.object({ key: verseKey, text: z.string(), updatedAt: isoTime });
const notesSchema = z.record(z.string(), noteSchema);
const readSchema = z.record(z.string(), isoTime);
const momentsSchema = z.array(surahNumber);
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

export function createLocalStore(storage: Storage | null): ProgressStore {
  // Holds a value only when storage couldn't take it (private mode, quota), so the session still works.
  const fallback = new Map<string, string>();

  function readRaw(key: string): string | null {
    const held = fallback.get(key);
    if (held !== undefined) return held;
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  function writeRaw(key: string, value: string): void {
    try {
      if (!storage) throw new Error('no storage');
      storage.setItem(key, value);
      fallback.delete(key);
    } catch {
      fallback.set(key, value);
    }
  }

  function load<S extends z.ZodType>(name: KeyName, schema: S, empty: z.output<S>): z.output<S> {
    const raw = readRaw(PROGRESS_KEYS[name]);
    if (raw === null) return empty;
    try {
      const parsed = schema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : empty;
    } catch {
      return empty;
    }
  }

  function save(name: KeyName, value: unknown): void {
    writeRaw(PROGRESS_KEYS[name], JSON.stringify(value));
  }

  const loadBookmarks = () => unique(load('bookmarks', bookmarksSchema, []));
  const loadNotes = () => load('notes', notesSchema, {});
  const loadRead = () => load('read', readSchema, {});
  const loadPrefs = (): ReaderPrefs => load('prefs', prefsSchema, DEFAULT_PREFS);

  return {
    async getBookmarks() {
      return loadBookmarks();
    },
    async toggleBookmark(key) {
      const current = loadBookmarks();
      const bookmarked = !current.includes(key);
      save('bookmarks', bookmarked ? [...current, key] : current.filter((k) => k !== key));
      return bookmarked;
    },
    async getLastSession() {
      return load<z.ZodType<ReadingSession | null>>('session', sessionSchema, null);
    },
    async saveSession(session) {
      save('session', session);
    },
    async getNote(key) {
      return loadNotes()[key] ?? null;
    },
    async saveNote(key, text) {
      const note: Note = { key, text, updatedAt: new Date().toISOString() };
      save('notes', { ...loadNotes(), [key]: note });
      return note;
    },
    async deleteNote(key) {
      const { [key]: _removed, ...rest } = loadNotes();
      save('notes', rest);
    },
    async getReadSurahs() {
      const out: Record<number, string> = {};
      for (const [key, at] of Object.entries(loadRead())) {
        const surah = Number(key);
        if (surahNumber.safeParse(surah).success) out[surah] = at;
      }
      return out;
    },
    async markSurahRead(surah) {
      save('read', { ...loadRead(), [surah]: new Date().toISOString() });
    },
    async unmarkSurahRead(surah) {
      const { [String(surah)]: _removed, ...rest } = loadRead();
      save('read', rest);
    },
    async getGoal() {
      return load<z.ZodType<Goal | null>>('goal', goalSchema, null);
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
      return unique(load('moments', momentsSchema, []));
    },
    async markMomentSeen(surah) {
      save('moments', unique([...load('moments', momentsSchema, []), surah]));
    },
  };
}
