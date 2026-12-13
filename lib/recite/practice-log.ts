import { z } from 'zod';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

export const PRACTICE_LOG_KEY = 'rv:v1:recite-practice-log';

const slipEntrySchema = z.object({
  key: z.string().regex(/^\d+:\d+$/),
  at: z.string().min(1),
});

const surahPracticeSchema = z.object({
  runs: z.number().int().min(1),
  lastRunAt: z.string().min(1),
  lastCleanAt: z.string().min(1).nullable(),
  /** Confirmed slip verse keys + ISO dates recorded at session end (D-143, migration-safe default). */
  slips: z.array(slipEntrySchema).default([]),
  /** When each ayah was last recited cleanly: an earlier slip on it is put right (D-170). */
  clean: z.record(z.string(), z.string()).default({}),
});

const practiceLogSchema = z.record(z.string(), surahPracticeSchema);

type SurahPracticeRecord = z.infer<typeof surahPracticeSchema>;
export type PracticeLog = Record<number, SurahPracticeRecord>;

/** What "often" means for the Revise card: this many slips on one ayah within this many days. */
export const SLIP_MIN_COUNT = 2;
export const SLIP_DAYS = 30;

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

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
  slipKeys: readonly string[] = [],
  cleanKeys: readonly string[] = [],
): PracticeLog {
  const current = readPracticeLog(storage);
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAH_COUNT) return current;
  const prev = current[surah];
  const nowMs = Date.parse(nowIso);
  const keptSlips = (prev?.slips ?? []).filter((entry) => {
    const t = Date.parse(entry.at);
    return Number.isNaN(nowMs) || Number.isNaN(t) || nowMs - t <= RETENTION_MS;
  });
  const keptClean = Object.entries(prev?.clean ?? {}).filter(([, at]) => {
    const t = Date.parse(at);
    return Number.isNaN(nowMs) || Number.isNaN(t) || nowMs - t <= RETENTION_MS;
  });
  const uniqueNew = [...new Set(slipKeys)].filter((key) => /^\d+:\d+$/.test(key));
  const nextSlips = [...keptSlips, ...uniqueNew.map((key) => ({ key, at: nowIso }))];

  const next: PracticeLog = {
    ...current,
    [surah]: {
      runs: (prev?.runs ?? 0) + 1,
      lastRunAt: nowIso,
      lastCleanAt: clean ? nowIso : (prev?.lastCleanAt ?? null),
      slips: nextSlips,
      clean: { ...Object.fromEntries(keptClean), ...Object.fromEntries(cleanKeys.map((k) => [k, nowIso])) },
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

/**
 * Counts confirmed slips per verse key within the last `days` days (default 30) and returns
 * those slipped at least `minCount` times (default 2).
 */
export function frequentSlips(
  log: PracticeLog,
  {
    minCount = SLIP_MIN_COUNT,
    days = SLIP_DAYS,
    nowMs = Date.now(),
  }: { minCount?: number; days?: number; nowMs?: number } = {},
): Map<string, number> {
  const cutoff = nowMs - days * DAY_MS;
  const counts = new Map<string, number>();
  for (const record of Object.values(log)) {
    for (const entry of record.slips ?? []) {
      const t = Date.parse(entry.at);
      if (!Number.isNaN(t) && t < cutoff) continue;
      counts.set(entry.key, (counts.get(entry.key) ?? 0) + 1);
    }
  }
  const frequent = new Map<string, number>();
  for (const [key, count] of counts) {
    if (count >= minCount) frequent.set(key, count);
  }
  return frequent;
}

/**
 * Ayahs that slipped in the last `days` days and have not been recited cleanly since, in mushaf order: the
 * Practise page's "Your slips".
 */
export function outstandingSlips(
  log: PracticeLog,
  { days = SLIP_DAYS, nowMs = Date.now() }: { days?: number; nowMs?: number } = {},
): string[] {
  const cutoff = nowMs - days * DAY_MS;
  const keys = new Set<string>();
  for (const record of Object.values(log)) {
    for (const { key, at } of record.slips) {
      const slipped = Date.parse(at);
      const clean = Date.parse(record.clean[key] ?? '');
      if (slipped >= cutoff && !(clean > slipped)) keys.add(key);
    }
  }
  const order = (key: string) => {
    const [surah = 0, ayah = 0] = key.split(':').map(Number);
    return surah * 1000 + ayah;
  };
  return [...keys].sort((a, b) => order(a) - order(b));
}

export interface SurahSlipGroup {
  surah: number;
  keys: string[];
  minAyah: number;
  maxAyah: number;
}

/** Groups frequent slips (≥2 in 30 days) by surah, sorted by most slips first. */
export function slipsBySurah(
  log: PracticeLog,
  opts?: { minCount?: number; days?: number; nowMs?: number },
): SurahSlipGroup[] {
  const freq = frequentSlips(log, opts);
  const bySurah = new Map<number, number[]>();
  for (const key of freq.keys()) {
    const [s, a] = key.split(':').map(Number);
    if (!s || !a) continue;
    const list = bySurah.get(s) ?? [];
    list.push(a);
    bySurah.set(s, list);
  }
  const groups: SurahSlipGroup[] = [];
  for (const [surah, ayahs] of bySurah) {
    ayahs.sort((a, b) => a - b);
    groups.push({
      surah,
      keys: ayahs.map((a) => `${surah}:${a}`),
      minAyah: ayahs[0] ?? 1,
      maxAyah: ayahs.at(-1) ?? 1,
    });
  }
  return groups.sort((a, b) => b.keys.length - a.keys.length || a.surah - b.surah);
}

export function isSameDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
