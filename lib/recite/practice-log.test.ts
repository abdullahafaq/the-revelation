import { describe, expect, it } from 'vitest';
import {
  frequentSlips,
  PRACTICE_LOG_KEY,
  passageProgress,
  readPracticeLog,
  recordPracticeRun,
  slipsBySurah,
  versesToGoOver,
} from './practice-log.ts';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('versesToGoOver', () => {
  const nowMs = Date.parse('2026-12-13T12:00:00.000Z');
  const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`;
  const log = {
    67: {
      runs: 3,
      lastRunAt: at(12),
      lastCleanAt: null,
      slips: [
        { key: '67:9', at: at(10), words: 2, skipped: false },
        { key: '67:2', at: at(10) },
        { key: '67:2', at: at(11), words: 1, skipped: true },
        { key: '67:4', at: at(10) },
        { key: '67:5', at: '2026-10-01T00:00:00.000Z' },
      ],
      clean: { '67:4': at(11), '67:2': '2026-12-10T12:00:00.000Z', '67:1': at(9), '67:7': at(9) },
      pauses: [
        { key: '67:7', at: at(10) },
        { key: '67:7', at: at(12) },
        { key: '67:8', at: at(12) },
        { key: '67:1', at: at(8) },
        { key: '67:1', at: at(8) },
      ],
    },
  };

  it('lists recent slips and repeated pauses, newest first, until the ayah is recited cleanly', () => {
    expect(versesToGoOver(log, { nowMs }).map((v) => [v.key, v.reason, v.count])).toEqual([
      ['67:7', 'paused', 2],
      ['67:2', 'skipped', 1],
      ['67:9', 'word', 2],
    ]);
  });

  it('counts an ayah to go over again as not yet clean', () => {
    const over = new Set(versesToGoOver(log, { nowMs }).map((v) => v.key));
    expect(passageProgress(log, over, [{ surah: 67, fromAyah: 1, toAyah: 10 }])).toEqual({
      clean: 2,
      total: 10,
      toGoOver: 3,
    });
  });
});

describe('practice-log', () => {
  it('records runs and preserves lastCleanAt across non-clean runs', () => {
    const storage = memoryStorage();
    recordPracticeRun(67, true, '2026-12-10T10:00:00.000Z', storage);
    recordPracticeRun(67, false, '2026-12-11T10:00:00.000Z', storage);

    const log = readPracticeLog(storage);
    expect(log[67]).toEqual({
      runs: 2,
      lastRunAt: '2026-12-11T10:00:00.000Z',
      lastCleanAt: '2026-12-10T10:00:00.000Z',
      slips: [],
      clean: {},
      pauses: [],
    });
  });

  it('migrates legacy records without a slips field safely', () => {
    const storage = memoryStorage();
    storage.setItem(
      PRACTICE_LOG_KEY,
      JSON.stringify({ 67: { runs: 1, lastRunAt: '2026-12-01T10:00:00.000Z', lastCleanAt: null } }),
    );
    expect(readPracticeLog(storage)[67]?.slips).toEqual([]);
  });

  it('tracks confirmed slips and returns ayahs slipped >= 2 times in the last 30 days', () => {
    const storage = memoryStorage();
    recordPracticeRun(67, false, '2026-10-01T10:00:00.000Z', storage, ['67:3']);
    recordPracticeRun(67, false, '2026-12-05T10:00:00.000Z', storage, ['67:3', '67:5']);
    recordPracticeRun(67, false, '2026-12-10T10:00:00.000Z', storage, ['67:5', '67:8']);
    recordPracticeRun(67, false, '2026-12-11T10:00:00.000Z', storage, ['67:8']);

    const log = readPracticeLog(storage);
    const nowMs = Date.parse('2026-12-11T12:00:00.000Z');
    const freq = frequentSlips(log, { nowMs });
    expect([...freq.entries()]).toEqual([
      ['67:5', 2],
      ['67:8', 2],
    ]);

    expect(slipsBySurah(log, { nowMs })).toEqual([
      { surah: 67, keys: ['67:5', '67:8'], minAyah: 5, maxAyah: 8 },
    ]);
  });

  it('ignores corrupt localStorage payloads safely', () => {
    const storage = memoryStorage();
    storage.setItem(PRACTICE_LOG_KEY, '{"67":{"runs":"bad"}}');
    expect(readPracticeLog(storage)).toEqual({});
  });
});
