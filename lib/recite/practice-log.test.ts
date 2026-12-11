import { describe, expect, it } from 'vitest';
import { isSameDay, PRACTICE_LOG_KEY, readPracticeLog, recordPracticeRun } from './practice-log.ts';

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
    });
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
