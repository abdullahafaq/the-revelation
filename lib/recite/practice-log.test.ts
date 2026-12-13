import { describe, expect, it } from 'vitest';
import {
  frequentSlips,
  isSameDay,
  outstandingSlips,
  PRACTICE_LOG_KEY,
  readPracticeLog,
  recordPracticeRun,
  slipsBySurah,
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

describe('outstandingSlips', () => {
  const now = Date.parse('2026-12-13T12:00:00.000Z');
  const log = {
    67: {
      runs: 3,
      lastRunAt: '2026-12-12T00:00:00.000Z',
      lastCleanAt: null,
      slips: [
        { key: '67:9', at: '2026-12-10T00:00:00.000Z' },
        { key: '67:2', at: '2026-12-10T00:00:00.000Z' },
        { key: '67:2', at: '2026-12-11T00:00:00.000Z' },
        { key: '67:4', at: '2026-12-10T00:00:00.000Z' },
        { key: '67:5', at: '2026-10-01T00:00:00.000Z' },
      ],
      clean: { '67:4': '2026-12-11T00:00:00.000Z', '67:2': '2026-12-10T12:00:00.000Z' },
    },
  };

  it('lists recent slips once, in order, until the ayah is recited cleanly', () => {
    expect(outstandingSlips(log, { nowMs: now })).toEqual(['67:2', '67:9']);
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

  it('compares ISO dates by calendar day', () => {
    expect(isSameDay('2026-12-11T01:00:00.000Z', '2026-12-11T23:59:59.000Z')).toBe(true);
    expect(isSameDay('2026-12-10T23:59:59.000Z', '2026-12-11T00:00:00.000Z')).toBe(false);
  });
});
