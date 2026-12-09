import { describe, expect, it, vi } from 'vitest';
import { NOTE_MAX } from './note-limits.ts';
import { QuranIdRefusal, type QuranIdStore } from './quran-id-store.ts';
import {
  applySync,
  checkSync,
  isEmptyPlan,
  nothingToBring,
  planSize,
  planSync,
  readSyncSide,
  SYNC_OFFERED_PREFIX,
  type SyncSide,
  syncFingerprint,
} from './sync.ts';
import type { Note, ReadingSession } from './types.ts';

const EMPTY: SyncSide = { bookmarks: [], session: null, notes: [] };

function session(at: string, surah = 68, ayah = 4): ReadingSession {
  return { surah, ayah, at };
}

function note(key: string, text: string, updatedAt = '2026-12-01T10:00:00.000Z'): Note {
  return { key, text, updatedAt };
}

describe('SYNC_OFFERED_PREFIX', () => {
  it('is versioned like the progress keys', () => {
    expect(SYNC_OFFERED_PREFIX).toMatch(/^rv:v1:[a-z]+:$/);
  });
});

describe('planSync', () => {
  it('plans only the bookmarks the account lacks', () => {
    const plan = planSync(
      { ...EMPTY, bookmarks: ['1:1', '68:4', '2:255'] },
      { ...EMPTY, bookmarks: ['68:4'] },
    );
    expect(plan.bookmarks).toEqual(['1:1', '2:255']);
  });

  it('plans the local session when the account has none', () => {
    const local = session('2026-12-01T10:00:00.000Z');
    expect(planSync({ ...EMPTY, session: local }, EMPTY).session).toEqual(local);
  });

  it('never plans the session when the account is already at the same verse', () => {
    // A device clock running fast makes the local time later; the place is still the same.
    const ahead = session('2027-01-01T10:00:00.000Z', 68, 4);
    const remote = session('2026-12-01T10:00:00.000Z', 68, 4);
    expect(planSync({ ...EMPTY, session: ahead }, { ...EMPTY, session: remote }).session).toBeNull();
  });

  it('plans the local session only when it is newer than the remote one', () => {
    const older = session('2026-12-01T10:00:00.000Z', 1, 1);
    const newer = session('2026-12-02T10:00:00.000Z', 2, 5);
    expect(planSync({ ...EMPTY, session: newer }, { ...EMPTY, session: older }).session).toEqual(newer);
    expect(planSync({ ...EMPTY, session: older }, { ...EMPTY, session: newer }).session).toBeNull();
    expect(planSync({ ...EMPTY, session: older }, { ...EMPTY, session: older }).session).toBeNull();
  });

  it('plans a local note on a verse the account has no note on', () => {
    const local = note('68:4', 'A reflection on character');
    expect(planSync({ ...EMPTY, notes: [local] }, EMPTY).notes).toEqual([local]);
  });

  it('skips a local note the account already has, ignoring surrounding space', () => {
    const local = note('68:4', '  A reflection on character ');
    const remote = note('68:4', 'A reflection on character');
    expect(planSync({ ...EMPTY, notes: [local] }, { ...EMPTY, notes: [remote] }).notes).toEqual([]);
  });

  it('plans a local note beside a different note the account has on that verse', () => {
    const local = note('68:4', 'Written on this device');
    const remote = note('68:4', 'Written on quran.com');
    expect(planSync({ ...EMPTY, notes: [local] }, { ...EMPTY, notes: [remote] }).notes).toEqual([local]);
  });

  it('skips a local note too short for Quran ID to keep', () => {
    expect(planSync({ ...EMPTY, notes: [note('1:1', ' ok  ')] }, EMPTY).notes).toEqual([]);
  });

  it('skips a local note too long for Quran ID to keep', () => {
    const long = note('1:1', 'a'.repeat(NOTE_MAX + 1));
    expect(planSync({ ...EMPTY, notes: [long] }, EMPTY).notes).toEqual([]);
  });

  it('is empty when this device has nothing', () => {
    const remote: SyncSide = {
      bookmarks: ['1:1'],
      session: session('2026-12-01T10:00:00.000Z'),
      notes: [note('1:1', 'Already on the account')],
    };
    expect(isEmptyPlan(planSync(EMPTY, remote))).toBe(true);
    expect(isEmptyPlan(planSync(EMPTY, EMPTY))).toBe(true);
  });

  it('is not empty when any one thing is missing', () => {
    expect(isEmptyPlan(planSync({ ...EMPTY, bookmarks: ['1:1'] }, EMPTY))).toBe(false);
    expect(isEmptyPlan(planSync({ ...EMPTY, session: session('2026-12-01T10:00:00.000Z') }, EMPTY))).toBe(
      false,
    );
    expect(isEmptyPlan(planSync({ ...EMPTY, notes: [note('1:1', 'A longer note')] }, EMPTY))).toBe(false);
  });
});

/**
 * The Quran ID store as `applySync` sees it. Every method that could remove or write over something
 * on the account rejects, so the test fails if sync ever reaches for one.
 */
function fakeStore(overrides: Partial<QuranIdStore> = {}) {
  const forbidden = vi.fn(() => Promise.reject(new Error('sync must only add')));
  const store = {
    addBookmark: vi.fn(async (_key: string) => undefined),
    appendNote: vi.fn(async (key: string, text: string) => note(key, text)),
    saveSession: vi.fn(async (_session: ReadingSession) => undefined),
    setBookmark: forbidden,
    saveNote: forbidden,
    deleteNote: forbidden,
    ...overrides,
  };
  return { store: store as unknown as QuranIdStore, forbidden };
}

describe('applySync', () => {
  const plan = {
    bookmarks: ['1:1', '2:255', '68:4'],
    session: session('2026-12-02T10:00:00.000Z'),
    notes: [note('68:4', 'A reflection on character'), note('2:255', 'The Throne verse')],
  };

  it('adds everything, and only ever adds', async () => {
    const { store, forbidden } = fakeStore();
    const result = await applySync(plan, store);
    expect(result).toEqual({
      done: { bookmarks: 3, notes: 2, session: 1 },
      failed: { bookmarks: 0, notes: 0, session: 0 },
      stopped: false,
    });
    expect(vi.mocked(store.addBookmark).mock.calls.map(([key]) => key)).toEqual(['1:1', '2:255', '68:4']);
    expect(vi.mocked(store.appendNote).mock.calls).toEqual([
      ['68:4', 'A reflection on character'],
      ['2:255', 'The Throne verse'],
    ]);
    expect(store.saveSession).toHaveBeenCalledWith(plan.session);
    expect(forbidden).not.toHaveBeenCalled();
  });

  it('counts a bookmark Quran ID refuses and still does the rest', async () => {
    const { store } = fakeStore({
      addBookmark: vi.fn(async (key: string) => {
        if (key === '2:255') throw new QuranIdRefusal('bad request');
      }),
    });
    const result = await applySync(plan, store);
    expect(result.failed).toEqual({ bookmarks: 1, notes: 0, session: 0 });
    expect(result.done).toEqual({ bookmarks: 2, notes: 2, session: 1 });
    expect(store.addBookmark).toHaveBeenCalledTimes(3);
    expect(store.appendNote).toHaveBeenCalledTimes(2);
  });

  it('counts a refused note and session', async () => {
    const failing = async () => {
      throw new QuranIdRefusal('bad request');
    };
    const { store } = fakeStore({ appendNote: vi.fn(failing), saveSession: vi.fn(failing) });
    const result = await applySync(plan, store);
    expect(result.failed).toEqual({ bookmarks: 0, notes: 2, session: 1 });
    expect(result.done).toEqual({ bookmarks: 3, notes: 0, session: 0 });
  });

  it('stops at the first outage: nothing more is sent, and the rest counts as not brought', async () => {
    const many = {
      bookmarks: Array.from({ length: 300 }, (_, i) => `2:${i + 1}`),
      session: session('2026-12-02T10:00:00.000Z'),
      notes: [note('68:4', 'A reflection on character')],
    };
    const addBookmark = vi.fn(async (_key: string) => {
      if (addBookmark.mock.calls.length === 65) throw new Error('Quran ID request failed (502)');
    });
    const { store } = fakeStore({ addBookmark });
    const result = await applySync(many, store);
    expect(addBookmark).toHaveBeenCalledTimes(65);
    expect(store.appendNote).not.toHaveBeenCalled();
    expect(store.saveSession).not.toHaveBeenCalled();
    expect(result).toEqual({
      done: { bookmarks: 64, notes: 0, session: 0 },
      failed: { bookmarks: 236, notes: 1, session: 1 },
      stopped: true,
    });
  });

  it('stops at a network failure the same way', async () => {
    const { store } = fakeStore({
      appendNote: vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    });
    const result = await applySync(plan, store);
    expect(store.appendNote).toHaveBeenCalledTimes(1);
    expect(store.saveSession).not.toHaveBeenCalled();
    expect(result).toEqual({
      done: { bookmarks: 3, notes: 0, session: 0 },
      failed: { bookmarks: 0, notes: 2, session: 1 },
      stopped: true,
    });
  });

  it('reports how many have gone so far, out of the whole plan', async () => {
    const { store } = fakeStore({
      addBookmark: vi.fn(async (key: string) => {
        if (key === '2:255') throw new QuranIdRefusal('bad request');
      }),
    });
    const progress = vi.fn();
    await applySync(plan, store, progress);
    expect(progress.mock.calls).toEqual([
      [1, 6],
      [2, 6],
      [3, 6],
      [4, 6],
      [5, 6],
      [6, 6],
    ]);
  });

  it('does nothing for an empty plan', async () => {
    const { store } = fakeStore();
    const result = await applySync(EMPTY, store);
    expect(result.done).toEqual({ bookmarks: 0, notes: 0, session: 0 });
    expect(store.addBookmark).not.toHaveBeenCalled();
    expect(store.appendNote).not.toHaveBeenCalled();
    expect(store.saveSession).not.toHaveBeenCalled();
  });
});

describe('planSize', () => {
  it('counts one write per bookmark and note, and one for the session', () => {
    expect(planSize(EMPTY)).toBe(0);
    expect(
      planSize({
        bookmarks: ['1:1', '2:255'],
        notes: [note('68:4', 'A reflection on character')],
        session: session('2026-12-02T10:00:00.000Z'),
      }),
    ).toBe(4);
  });
});

describe('readSyncSide', () => {
  it('reads bookmarks, the session and every note from one store', async () => {
    const side: SyncSide = {
      bookmarks: ['68:4'],
      session: session('2026-12-01T10:00:00.000Z'),
      notes: [note('1:1', 'a line or two')],
    };
    const store = {
      getBookmarks: vi.fn(async () => side.bookmarks),
      getLastSession: vi.fn(async () => side.session),
      getAllNotes: vi.fn(async () => side.notes),
    };
    expect(await readSyncSide(store)).toEqual(side);
  });

  it('fails when any read fails, so a partial view never plans a sync', async () => {
    const store = {
      getBookmarks: vi.fn(async () => []),
      getLastSession: vi.fn(async () => null),
      getAllNotes: vi.fn(async () => {
        throw new Error('502');
      }),
    };
    await expect(readSyncSide(store)).rejects.toThrow();
  });
});

function source(side: SyncSide) {
  return {
    getBookmarks: vi.fn(async () => side.bookmarks),
    getLastSession: vi.fn(async () => side.session),
    getAllNotes: vi.fn(async () => side.notes),
  };
}

const MINE: SyncSide = {
  bookmarks: ['68:4', '1:1'],
  session: session('2026-12-01T10:00:00.000Z'),
  notes: [note('68:4', 'A reflection on character'), note('2:255', 'The Throne verse')],
};

describe('nothingToBring', () => {
  it('is true for a device with nothing sync could send', () => {
    expect(nothingToBring(EMPTY)).toBe(true);
    expect(nothingToBring({ ...EMPTY, notes: [note('1:1', 'tiny')] })).toBe(true);
    expect(nothingToBring({ ...EMPTY, notes: [note('1:1', 'a'.repeat(NOTE_MAX + 1))] })).toBe(true);
  });

  it('is false once there is any bookmark, session or note Quran ID would keep', () => {
    expect(nothingToBring({ ...EMPTY, bookmarks: ['1:1'] })).toBe(false);
    expect(nothingToBring({ ...EMPTY, session: session('2026-12-01T10:00:00.000Z') })).toBe(false);
    expect(nothingToBring({ ...EMPTY, notes: [note('1:1', 'A longer note')] })).toBe(false);
  });
});

describe('syncFingerprint', () => {
  it('is the same whatever order the side was read in', () => {
    const shuffled: SyncSide = {
      ...MINE,
      bookmarks: [...MINE.bookmarks].reverse(),
      notes: [...MINE.notes].reverse(),
    };
    expect(syncFingerprint(shuffled)).toBe(syncFingerprint(MINE));
  });

  it('changes when any bookmark, the session or any note changes', () => {
    const base = syncFingerprint(MINE);
    expect(syncFingerprint({ ...MINE, bookmarks: [...MINE.bookmarks, '2:255'] })).not.toBe(base);
    expect(syncFingerprint({ ...MINE, session: session('2026-12-01T10:00:00.000Z', 68, 5) })).not.toBe(base);
    expect(syncFingerprint({ ...MINE, session: null })).not.toBe(base);
    expect(syncFingerprint({ ...MINE, notes: [note('68:4', 'A reflection, edited')] })).not.toBe(base);
  });
});

describe('checkSync', () => {
  it('never asks the account when this device has nothing to bring', async () => {
    const remote = source(MINE);
    const { plan } = await checkSync(source(EMPTY), remote, null);
    expect(isEmptyPlan(plan)).toBe(true);
    expect(remote.getBookmarks).not.toHaveBeenCalled();
    expect(remote.getLastSession).not.toHaveBeenCalled();
    expect(remote.getAllNotes).not.toHaveBeenCalled();
  });

  it('never asks the account while this device is as it was when nothing was found to bring', async () => {
    const remote = source(EMPTY);
    const { plan } = await checkSync(source(MINE), remote, syncFingerprint(MINE));
    expect(isEmptyPlan(plan)).toBe(true);
    expect(remote.getBookmarks).not.toHaveBeenCalled();
  });

  it('asks the account again once this device has changed, and plans what it lacks', async () => {
    const remote = source({ ...MINE, bookmarks: ['68:4'] });
    const known = syncFingerprint({ ...MINE, bookmarks: ['68:4'] });
    const check = await checkSync(source(MINE), remote, known);
    expect(remote.getBookmarks).toHaveBeenCalledOnce();
    expect(check.plan.bookmarks).toEqual(['1:1']);
    expect(check.fingerprint).toBe(syncFingerprint(MINE));
  });
});
