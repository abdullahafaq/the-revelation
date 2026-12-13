import { z } from 'zod';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { type AyahKey, ayahKey, ayahsOf, type Passage, parseAyahKey } from './passage.ts';

export const PRACTICE_LOG_KEY = 'rv:v1:recite-practice-log';

const slipEntrySchema = z.object({
  key: z.string().regex(/^\d+:\d+$/),
  at: z.string().min(1),
  /** How many words slipped, or that the ayah was skipped; absent in logs from before D-170. */
  words: z.number().int().positive().optional(),
  skipped: z.boolean().optional(),
});

const surahPracticeSchema = z.object({
  runs: z.number().int().min(1),
  lastRunAt: z.string().min(1),
  lastCleanAt: z.string().min(1).nullable(),
  /** Confirmed slip verse keys + ISO dates recorded at session end (D-143, migration-safe default). */
  slips: z.array(slipEntrySchema).default([]),
  /** When each ayah was last recited cleanly: an earlier slip on it is put right (D-170). */
  clean: z.record(z.string(), z.string()).default({}),
  /** Each time the reciter paused or peeked on an ayah without slipping on it. */
  pauses: z.array(z.object({ key: z.string().regex(/^\d+:\d+$/), at: z.string().min(1) })).default([]),
});

const practiceLogSchema = z.record(z.string(), surahPracticeSchema);

type SurahPracticeRecord = z.infer<typeof surahPracticeSchema>;
export type PracticeLog = Record<number, SurahPracticeRecord>;

/** What "often" means for the Revise card: this many slips on one ayah within this many days. */
export const SLIP_MIN_COUNT = 2;
export const SLIP_DAYS = 30;
/** Pausing once on an ayah is ordinary; twice is worth going over. */
const PAUSES_TO_GO_OVER = 2;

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

/** What a practice adds beyond its slips. */
interface RunDetail {
  clean?: readonly string[];
  paused?: readonly string[];
  /** How many words slipped on an ayah, or that it was skipped. */
  slipped?: Readonly<Record<string, { words: number; skipped: boolean }>>;
}

export function recordPracticeRun(
  surah: number,
  clean: boolean,
  nowIso: string = new Date().toISOString(),
  storage: Storage | null = browserStorage(),
  slipKeys: readonly string[] = [],
  detail: RunDetail = {},
): PracticeLog {
  const current = readPracticeLog(storage);
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAH_COUNT) return current;
  const prev = current[surah];
  const nowMs = Date.parse(nowIso);
  const recent = (entry: { at: string }) => {
    const t = Date.parse(entry.at);
    return Number.isNaN(nowMs) || Number.isNaN(t) || nowMs - t <= RETENTION_MS;
  };
  const isKey = (key: string) => /^\d+:\d+$/.test(key);

  const next: PracticeLog = {
    ...current,
    [surah]: {
      runs: (prev?.runs ?? 0) + 1,
      lastRunAt: nowIso,
      lastCleanAt: clean ? nowIso : (prev?.lastCleanAt ?? null),
      slips: [
        ...(prev?.slips ?? []).filter(recent),
        ...[...new Set(slipKeys)].filter(isKey).map((key) => ({ key, at: nowIso, ...detail.slipped?.[key] })),
      ],
      // Never thinned out: Progress counts every ayah ever recited cleanly, and there is one date for each.
      clean: {
        ...prev?.clean,
        ...Object.fromEntries((detail.clean ?? []).map((key) => [key, nowIso])),
      },
      pauses: [
        ...(prev?.pauses ?? []).filter(recent),
        ...(detail.paused ?? []).filter(isKey).map((key) => ({ key, at: nowIso })),
      ],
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

/** An ayah worth going over, and the plain reason why. */
export interface VerseToGoOver {
  key: AyahKey;
  surah: number;
  ayah: number;
  reason: 'word' | 'skipped' | 'paused';
  /** Words that slipped, or times paused. */
  count: number;
  at: number;
}

/**
 * Ayahs that slipped, or were paused on twice, in the last `days` days and have not been recited cleanly
 * since. The newest come first.
 */
export function versesToGoOver(
  log: PracticeLog,
  { days = SLIP_DAYS, nowMs = Date.now() }: { days?: number; nowMs?: number } = {},
): VerseToGoOver[] {
  const cutoff = nowMs - days * DAY_MS;
  const found = new Map<string, VerseToGoOver>();
  for (const record of Object.values(log)) {
    const open = ({ key, at }: { key: string; at: string }) => {
      const t = Date.parse(at);
      return t >= cutoff && !(Date.parse(record.clean[key] ?? '') > t);
    };
    const add = (key: string, rest: Pick<VerseToGoOver, 'reason' | 'count' | 'at'>) => {
      const ref = parseAyahKey(key);
      if (ref) found.set(key, { key: ayahKey(ref), ...ref, ...rest });
    };
    const paused = new Map<string, number[]>();
    for (const entry of record.pauses.filter(open))
      paused.set(entry.key, [...(paused.get(entry.key) ?? []), Date.parse(entry.at)]);
    for (const [key, times] of paused) {
      if (times.length >= PAUSES_TO_GO_OVER)
        add(key, { reason: 'paused', count: times.length, at: Math.max(...times) });
    }
    // A slip outweighs a pause, and the last slip is the one described.
    for (const slip of record.slips.filter(open))
      add(slip.key, {
        reason: slip.skipped ? 'skipped' : 'word',
        count: slip.words ?? 1,
        at: Date.parse(slip.at),
      });
  }
  return [...found.values()].sort((a, b) => b.at - a.at || a.surah - b.surah || a.ayah - b.ayah);
}

export interface PassageProgress {
  clean: number;
  total: number;
  toGoOver: number;
}

/** How much of a surah or a juz has been recited cleanly. An ayah to go over again is not counted clean. */
export function passageProgress(
  log: PracticeLog,
  toGoOver: ReadonlySet<string>,
  passage: Passage,
): PassageProgress {
  let clean = 0;
  let total = 0;
  let over = 0;
  for (const { surah, ayah } of ayahsOf(passage)) {
    const key = `${surah}:${ayah}`;
    total++;
    if (toGoOver.has(key)) over++;
    else if (log[surah]?.clean[key]) clean++;
  }
  return { clean, total, toGoOver: over };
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
