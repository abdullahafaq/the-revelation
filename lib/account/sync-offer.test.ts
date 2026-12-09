import { describe, expect, it } from 'vitest';
import { SYNC_OFFERED_PREFIX } from '@/lib/progress/sync';
import {
  checkedFingerprint,
  markChecked,
  markOffered,
  retryHint,
  rowPlan,
  wasOffered,
} from './sync-offer.ts';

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

describe('the last empty check', () => {
  it('remembers a fingerprint per account, beside the offer, and forgets it on null', () => {
    const storage = memory();
    expect(checkedFingerprint(storage, 'abc')).toBeNull();
    markChecked(storage, 'abc', 'f1');
    expect(checkedFingerprint(storage, 'abc')).toBe('f1');
    expect(checkedFingerprint(storage, 'other')).toBeNull();
    expect(wasOffered(storage, 'abc')).toBe(false);
    expect(storage.getItem(`${SYNC_OFFERED_PREFIX}abc:checked`)).toBe('f1');
    markChecked(storage, 'abc', null);
    expect(checkedFingerprint(storage, 'abc')).toBeNull();
  });

  it('reads as never checked when storage is unavailable, so the account is asked', () => {
    expect(checkedFingerprint(null, 'abc')).toBeNull();
    expect(checkedFingerprint(broken, 'abc')).toBeNull();
    expect(() => markChecked(broken, 'abc', 'f1')).not.toThrow();
    expect(() => markChecked(null, 'abc', null)).not.toThrow();
  });
});

describe('the retry hint', () => {
  const empty = { bookmarks: [], session: null, notes: [] };
  const left = { ...empty, bookmarks: ['2:255'] };

  it('points at the profile only when its row has something to offer', () => {
    expect(rowPlan(left)).toBe(left);
    expect(retryHint(rowPlan(left))).toBe('profile');
  });

  it('says later when the account could not be checked, so the row is hidden', () => {
    expect(retryHint(null)).toBe('later');
  });

  it('says later when nothing is left to bring, so the row is hidden', () => {
    expect(rowPlan(empty)).toBeNull();
    expect(retryHint(rowPlan(empty))).toBe('later');
    expect(retryHint(empty)).toBe('later');
  });
});
