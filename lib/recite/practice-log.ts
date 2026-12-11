import { z } from 'zod';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

export const PRACTICE_LOG_KEY = 'rv:v1:recite-practice-log';

const surahPracticeSchema = z.object({
  runs: z.number().int().min(1),
  lastRunAt: z.string().min(1),
  lastCleanAt: z.string().min(1).nullable(),
});

const practiceLogSchema = z.record(z.string(), surahPracticeSchema);

type SurahPracticeRecord = z.infer<typeof surahPracticeSchema>;
export type PracticeLog = Record<number, SurahPracticeRecord>;

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readPracticeLog(storage: Storage | null = browserStorage()): PracticeLog {
  if (!storage) return {};
  try {
    const raw = storage.getItem(PRACTICE_LOG_KEY);
    if (!raw) return {};
    const parsed = practiceLogSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    const out: PracticeLog = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      const n = Number(k);
      if (Number.isInteger(n) && n >= 1 && n <= SURAH_COUNT) {
        out[n] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function recordPracticeRun(
  surah: number,
  clean: boolean,
  nowIso: string = new Date().toISOString(),
  storage: Storage | null = browserStorage(),
): PracticeLog {
  const current = readPracticeLog(storage);
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAH_COUNT) return current;
  const prev = current[surah];
  const next: PracticeLog = {
    ...current,
    [surah]: {
      runs: (prev?.runs ?? 0) + 1,
      lastRunAt: nowIso,
      lastCleanAt: clean ? nowIso : (prev?.lastCleanAt ?? null),
    },
  };
  if (storage) {
    try {
      storage.setItem(PRACTICE_LOG_KEY, JSON.stringify(next));
    } catch {
      // Quota or private-mode restriction: keep in-memory state quietly.
    }
  }
  return next;
}

export function isSameDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
