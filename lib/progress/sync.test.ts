import { describe, expect, it, vi } from 'vitest';
import { applySync, isEmptyPlan, planSync, SYNC_OFFERED_PREFIX, type SyncSide } from './sync.ts';
import type { Note, ProgressStore, ReadingSession } from './types.ts';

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

  it('never plans over a different note the account has on that verse', () => {
    const local = note('68:4', 'Written on this device');
    const remote = note('68:4', 'Written on quran.com');
    expect(planSync({ ...EMPTY, notes: [local] }, { ...EMPTY, notes: [remote] }).notes).toEqual([]);
  });

  it('skips a local note too short for Quran ID to keep', () => {
    expect(planSync({ ...EMPTY, notes: [note('1:1', ' ok  ')] }, EMPTY).notes).toEqual([]);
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

/** Only what `applySync` writes through; the rest throws so a stray call fails the test. */
function fakeStore(overrides: Partial<ProgressStore>): ProgressStore {
  const unexpected = () => Promise.reject(new Error('unexpected call'));
  return {
    getBookmarks: async () => [],
    toggleBookmark: async () => true,
    getLastSession: unexpected,
    saveSession: async () => undefined,
    getNote: unexpected,
    getLatestNote: unexpected,
    saveNote: async (key, text) => note(key, text),
    deleteNote: unexpected,
    getReadSurahs: unexpected,
    markSurahRead: unexpected,
    unmarkSurahRead: unexpected,
    getGoal: unexpected,
    getPrefs: unexpected,
    setPrefs: unexpected,
    getSeenMoments: unexpected,
    markMomentSeen: unexpected,
    ...overrides,
  };
}

describe('applySync', () => {
  const plan = {
    bookmarks: ['1:1', '2:255', '68:4'],
    session: session('2026-12-02T10:00:00.000Z'),
    notes: [note('68:4', 'A reflection on character'), note('2:255', 'The Throne verse')],
  };

  it('writes everything and counts it', async () => {
    const store = fakeStore({});
    const result = await applySync(plan, store);
    expect(result).toEqual({
      done: { bookmarks: 3, notes: 2, session: 1 },
      failed: { bookmarks: 0, notes: 0, session: 0 },
    });
  });

  it('counts a failing bookmark and still does the rest', async () => {
    const toggleBookmark = vi.fn(async (key: string) => {
      if (key === '2:255') throw new Error('upstream');
      return true;
    });
    const saveNote = vi.fn(async (key: string, text: string) => note(key, text));
    const saveSession = vi.fn(async () => undefined);
    const result = await applySync(plan, fakeStore({ toggleBookmark, saveNote, saveSession }));
    expect(result.failed).toEqual({ bookmarks: 1, notes: 0, session: 0 });
    expect(result.done).toEqual({ bookmarks: 2, notes: 2, session: 1 });
    expect(toggleBookmark).toHaveBeenCalledTimes(3);
    expect(saveNote).toHaveBeenCalledTimes(2);
    expect(saveSession).toHaveBeenCalledWith(plan.session);
  });

  it('counts a failing note and session', async () => {
    const result = await applySync(
      plan,
      fakeStore({
        saveNote: async () => {
          throw new Error('upstream');
        },
        saveSession: async () => {
          throw new Error('upstream');
        },
      }),
    );
    expect(result.failed).toEqual({ bookmarks: 0, notes: 2, session: 1 });
    expect(result.done).toEqual({ bookmarks: 3, notes: 0, session: 0 });
  });

  it('never removes a bookmark the account gained since the plan was made', async () => {
    const toggleBookmark = vi.fn(async (_key: string) => true);
    const result = await applySync(
      { ...plan, notes: [], session: null },
      fakeStore({ getBookmarks: async () => ['2:255'], toggleBookmark }),
    );
    expect(toggleBookmark.mock.calls.map(([key]) => key)).toEqual(['1:1', '68:4']);
    expect(result.done.bookmarks).toBe(3);
  });

  it('puts back a bookmark a toggle removed after all', async () => {
    const toggleBookmark = vi.fn<(key: string) => Promise<boolean>>();
    toggleBookmark.mockResolvedValueOnce(false).mockResolvedValue(true);
    const result = await applySync(
      { bookmarks: ['1:1'], notes: [], session: null },
      fakeStore({ toggleBookmark }),
    );
    expect(toggleBookmark).toHaveBeenCalledTimes(2);
    expect(result.done.bookmarks).toBe(1);
  });

  it('counts every bookmark as failed when the list cannot be read', async () => {
    const toggleBookmark = vi.fn(async () => true);
    const result = await applySync(
      { ...plan, notes: [], session: null },
      fakeStore({
        getBookmarks: async () => {
          throw new Error('upstream');
        },
        toggleBookmark,
      }),
    );
    expect(result.failed.bookmarks).toBe(3);
    expect(toggleBookmark).not.toHaveBeenCalled();
  });

  it('does nothing for an empty plan', async () => {
    const toggleBookmark = vi.fn(async () => true);
    const getBookmarks = vi.fn(async () => []);
    const result = await applySync(EMPTY, fakeStore({ toggleBookmark, getBookmarks }));
    expect(result.done).toEqual({ bookmarks: 0, notes: 0, session: 0 });
    expect(getBookmarks).not.toHaveBeenCalled();
  });
});
