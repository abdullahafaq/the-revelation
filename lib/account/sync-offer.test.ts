import { describe, expect, it } from 'vitest';
import { SYNC_OFFERED_PREFIX } from '@/lib/progress/sync';
import {
  afterSync,
  checkedFingerprint,
  markChecked,
  markOffered,
  nextCheck,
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

describe('the next check', () => {
  const load = { account: 'acc', attempt: 0, wanted: false, offered: false, started: null };

  it('starts one on a load before the sheet is offered, trusting the fingerprint', () => {
    expect(nextCheck(load)).toEqual({ kind: 'start', key: expect.any(String), trustFingerprint: true });
  });

  it('leaves a check already started under the same key alone', () => {
    const step = nextCheck(load);
    if (step.kind !== 'start') throw new Error('expected a check to start');
    expect(nextCheck({ ...load, started: step.key })).toEqual({ kind: 'running' });
  });

  it("reads the account when the profile's row asks after a load's check, even one that skipped it", () => {
    const first = nextCheck(load);
    if (first.kind !== 'start') throw new Error('expected a check to start');
    const row = nextCheck({ ...load, wanted: true, started: first.key });
    expect(row).toEqual({ kind: 'start', key: expect.any(String), trustFingerprint: false });
    if (row.kind !== 'start') throw new Error('expected a check to start');
    expect(row.key).not.toBe(first.key);
    expect(nextCheck({ ...load, wanted: true, started: row.key })).toEqual({ kind: 'running' });
  });

  it('checks nothing once offered unless the row asks', () => {
    expect(nextCheck({ ...load, offered: true })).toEqual({ kind: 'none' });
    expect(nextCheck({ ...load, offered: true, wanted: true })).toMatchObject({
      kind: 'start',
      trustFingerprint: false,
    });
  });

  it('starts again for a new attempt', () => {
    const row = nextCheck({ ...load, wanted: true });
    if (row.kind !== 'start') throw new Error('expected a check to start');
    expect(nextCheck({ ...load, wanted: true, attempt: 1, started: row.key })).toMatchObject({
      kind: 'start',
    });
  });
});

describe('after a sync', () => {
  const zero = { bookmarks: 0, notes: 0, session: 0 } as const;

  it('asks the account nothing more after a run that stopped at an outage', () => {
    const failed = { bookmarks: 236, notes: 1, session: 1 } as const;
    expect(afterSync({ done: { ...zero, bookmarks: 64 }, failed, stopped: true })).toBe('unreachable');
  });

  it('needs no check when everything went across', () => {
    expect(afterSync({ done: { bookmarks: 3, notes: 1, session: 1 }, failed: zero, stopped: false })).toBe(
      'done',
    );
  });

  it('checks again only when Quran ID refused some items and took the rest', () => {
    expect(
      afterSync({ done: { ...zero, bookmarks: 2 }, failed: { ...zero, bookmarks: 1 }, stopped: false }),
    ).toBe('recheck');
  });
});
