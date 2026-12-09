import { describe, expect, it } from 'vitest';
import { SYNC_OFFERED_PREFIX } from '@/lib/progress/sync';
import { markOffered, wasOffered } from './sync-offer.ts';

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

const broken = {
  getItem: () => {
    throw new DOMException('denied', 'SecurityError');
  },
  setItem: () => {
    throw new DOMException('full', 'QuotaExceededError');
  },
} as unknown as Storage;

describe('the sync offer', () => {
  it('is offered once per account', () => {
    const storage = memory();
    expect(wasOffered(storage, 'abc')).toBe(false);
    markOffered(storage, 'abc');
    expect(wasOffered(storage, 'abc')).toBe(true);
    expect(wasOffered(storage, 'other')).toBe(false);
    expect(storage.getItem(`${SYNC_OFFERED_PREFIX}abc`)).not.toBeNull();
  });

  it('reads as offered when storage is unavailable, so the sheet never nags', () => {
    expect(wasOffered(null, 'abc')).toBe(true);
    expect(wasOffered(broken, 'abc')).toBe(true);
    expect(() => markOffered(broken, 'abc')).not.toThrow();
    expect(() => markOffered(null, 'abc')).not.toThrow();
  });
});
