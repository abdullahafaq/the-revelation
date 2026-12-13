import { expect, it } from 'vitest';
import { hideRevise, isReviseHidden } from './revise-hidden';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
}

it('"Not today" lasts to the end of the local day and returns on the next', () => {
  const storage = memoryStorage();
  expect(isReviseHidden(storage, new Date(2026, 11, 31, 9))).toBe(false);
  hideRevise(storage, new Date(2026, 11, 31, 9));
  expect(isReviseHidden(storage, new Date(2026, 11, 31, 23, 59))).toBe(true);
  expect(isReviseHidden(storage, new Date(2027, 0, 1, 0, 0))).toBe(false);
});

it('stays quiet when storage is missing or throws', () => {
  const broken = {
    getItem: () => {
      throw new Error('refused');
    },
    setItem: () => {
      throw new Error('full');
    },
  } as unknown as Storage;
  for (const storage of [null, broken]) {
    expect(() => hideRevise(storage, new Date())).not.toThrow();
    expect(isReviseHidden(storage, new Date())).toBe(false);
  }
});
