import { describe, expect, it } from 'vitest';
import { MUSHAF_LAST_PAGE_KEY, readLastMushafPage, writeLastMushafPage } from './mushaf-page-store.ts';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('mushaf-page-store', () => {
  it('writes and reads a valid page number', () => {
    const storage = memoryStorage();
    expect(readLastMushafPage(storage)).toBeNull();
    writeLastMushafPage(582, storage);
    expect(readLastMushafPage(storage)).toBe(582);
  });

  it('rejects out-of-range or corrupt values', () => {
    const storage = memoryStorage();
    writeLastMushafPage(999, storage);
    expect(readLastMushafPage(storage)).toBeNull();
    storage.setItem(MUSHAF_LAST_PAGE_KEY, '"bad"');
    expect(readLastMushafPage(storage)).toBeNull();
  });
});
