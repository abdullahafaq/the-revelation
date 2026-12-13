import { describe, expect, it } from 'vitest';
import { ACCOUNT_SEEN_KEY } from '../account/seen.ts';
import { CONSENT_KEY } from '../consent/consent.ts';
import { MUSHAF_BACKDROP_KEY } from '../recite/mushaf-backdrop.ts';
import { MUSHAF_LAST_PAGE_KEY } from '../recite/mushaf-page-store.ts';
import { PRACTICE_LOG_KEY } from '../recite/practice-log.ts';
import { PROGRESS_KEYS } from './keys.ts';
import {
  clearDeviceProgress,
  createLocalStore,
  DEFAULT_PREFS,
  forgetDevice,
  PREF_LIMITS,
} from './local-store.ts';
import { SYNC_OFFERED_PREFIX } from './sync.ts';
import type { ReaderTheme } from './types.ts';

class FakeStorage implements Storage {
  data = new Map<string, string>();
  failWrites = false;
  failRemoves = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    if (this.failRemoves) throw new DOMException('refused', 'SecurityError');
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new DOMException('full', 'QuotaExceededError');
    this.data.set(key, value);
  }
}

describe('PROGRESS_KEYS', () => {
  it('versions every key', () => {
    for (const key of Object.values(PROGRESS_KEYS)) expect(key).toMatch(/^rv:v1:[a-z]+$/);
  });
});

describe('bookmarks', () => {
  it('sets and clears a bookmark as asked, and setting twice changes nothing', async () => {
    const store = createLocalStore(new FakeStorage());
    expect(await store.setBookmark('68:4', true)).toBe(true);
    expect(await store.setBookmark('1:1', true)).toBe(true);
    expect(await store.setBookmark('68:4', true)).toBe(true);
    expect(await store.getBookmarks()).toEqual(['68:4', '1:1']);
    expect(await store.setBookmark('68:4', false)).toBe(false);
    expect(await store.setBookmark('68:4', false)).toBe(false);
    expect(await store.getBookmarks()).toEqual(['1:1']);
  });

  it('collapses duplicates already in storage', async () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.bookmarks, JSON.stringify(['2:1', '2:1', '3:1']));
    expect(await createLocalStore(storage).getBookmarks()).toEqual(['2:1', '3:1']);
  });
});

describe('session, notes, read, moments, goal', () => {
  it('saves and reads the last session', async () => {
    const store = createLocalStore(new FakeStorage());
    const session = { surah: 68, ayah: 4, at: '2026-12-08T10:00:00.000Z' };
    await store.saveSession(session);
    expect(await store.getLastSession()).toEqual(session);
  });

  it('saves, reads and deletes a note', async () => {
    const store = createLocalStore(new FakeStorage());
    const note = await store.saveNote('68:4', 'a thought');
    expect(note.key).toBe('68:4');
    expect(await store.getNote('68:4')).toEqual(note);
    await store.deleteNote('68:4');
    expect(await store.getNote('68:4')).toBeNull();
  });

  it('marks and unmarks surahs read', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.markSurahRead(68);
    expect(Object.keys(await store.getReadSurahs())).toEqual(['68']);
    await store.unmarkSurahRead(68);
    expect(await store.getReadSurahs()).toEqual({});
  });

  it('records each seen moment once', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.markMomentSeen(96);
    await store.markMomentSeen(96);
    expect(await store.getSeenMoments()).toEqual([96]);
  });

  it('reads a stored goal and returns null for an invalid one', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    expect(await store.getGoal()).toBeNull();
    storage.setItem(
      PROGRESS_KEYS.goal,
      JSON.stringify({ kind: 'months', months: 3, createdAt: '2026-12-08T00:00:00.000Z' }),
    );
    expect(await store.getGoal()).toMatchObject({ kind: 'months', months: 3 });
    storage.setItem(PROGRESS_KEYS.goal, JSON.stringify({ kind: 'months', months: -1 }));
    expect(await store.getGoal()).toBeNull();
  });
});

describe('corrupt data', () => {
  it('falls back to defaults under every key', async () => {
    const storage = new FakeStorage();
    for (const key of Object.values(PROGRESS_KEYS)) storage.setItem(key, '{not json');
    const store = createLocalStore(storage);
    expect(await store.getBookmarks()).toEqual([]);
    expect(await store.getLastSession()).toBeNull();
    expect(await store.getNote('1:1')).toBeNull();
    expect(await store.getReadSurahs()).toEqual({});
    expect(await store.getGoal()).toBeNull();
    expect(await store.getPrefs()).toEqual(DEFAULT_PREFS);
    expect(await store.getSeenMoments()).toEqual([]);
  });

  it('falls back to defaults for valid JSON of the wrong shape', async () => {
    const storage = new FakeStorage();
    for (const key of Object.values(PROGRESS_KEYS)) storage.setItem(key, '42');
    const store = createLocalStore(storage);
    expect(await store.getBookmarks()).toEqual([]);
    expect(await store.getPrefs()).toEqual(DEFAULT_PREFS);
  });

  it('repairs one bad pref field without losing the others', async () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.prefs, JSON.stringify({ theme: 'night', mode: 'sideways' }));
    expect(await createLocalStore(storage).getPrefs()).toEqual({ ...DEFAULT_PREFS, theme: 'night' });
  });

  it('keeps a saved translation id and reads a malformed one as the default', async () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.prefs, JSON.stringify({ translationId: 85 }));
    expect((await createLocalStore(storage).getPrefs()).translationId).toBe(85);
    storage.setItem(PROGRESS_KEYS.prefs, JSON.stringify({ translationId: '85' }));
    expect((await createLocalStore(storage).getPrefs()).translationId).toBeNull();
    storage.setItem(PROGRESS_KEYS.prefs, JSON.stringify({ translationId: -1 }));
    expect((await createLocalStore(storage).getPrefs()).translationId).toBeNull();
  });
});

describe('prefs', () => {
  it('clamps sizes to their ranges and steps', async () => {
    const store = createLocalStore(new FakeStorage());
    expect((await store.setPrefs({ arabicSize: 99 })).arabicSize).toBe(48);
    expect((await store.setPrefs({ arabicSize: 3 })).arabicSize).toBe(26);
    expect((await store.setPrefs({ arabicSize: 35 })).arabicSize % 2).toBe(0);
    expect((await store.setPrefs({ translationSize: 40 })).translationSize).toBe(26);
    expect((await store.setPrefs({ translationSize: 16.6 })).translationSize).toBe(17);
  });

  it('merges a patch and stores a plain object under the prefs key', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    const night: ReaderTheme = 'night';
    await store.setPrefs({ theme: night });
    await store.setPrefs({ wordByWord: true });
    const raw = JSON.parse(storage.getItem(PROGRESS_KEYS.prefs) ?? 'null');
    expect(raw).toEqual({ ...DEFAULT_PREFS, theme: 'night', wordByWord: true });
  });
});

describe('storage failures', () => {
  it('keeps working when setItem throws', async () => {
    const storage = new FakeStorage();
    storage.failWrites = true;
    const store = createLocalStore(storage);
    expect(await store.setBookmark('68:4', true)).toBe(true);
    expect(await store.getBookmarks()).toEqual(['68:4']);
    expect((await store.setPrefs({ theme: 'night' })).theme).toBe('night');
    expect((await store.getPrefs()).theme).toBe('night');
  });

  it('works with no storage at all', async () => {
    const store = createLocalStore(null);
    await store.setBookmark('1:1', true);
    await store.markSurahRead(1);
    expect(await store.getBookmarks()).toEqual(['1:1']);
    expect(Object.keys(await store.getReadSurahs())).toEqual(['1']);
  });

  it('ignores old rv:v0 keys', async () => {
    const storage = new FakeStorage();
    storage.setItem('rv:v0:bookmarks', JSON.stringify(['1:1']));
    storage.setItem('rv:v0:prefs', JSON.stringify({ theme: 'night' }));
    const store = createLocalStore(storage);
    expect(await store.getBookmarks()).toEqual([]);
    expect(await store.getPrefs()).toEqual(DEFAULT_PREFS);
  });
});

describe('one bad entry', () => {
  it('keeps the valid entries around a bad stored one', async () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.bookmarks, JSON.stringify(['1:1', '68:0', 7, '2:2']));
    storage.setItem(PROGRESS_KEYS.moments, JSON.stringify([96, 115, 'x', 68]));
    const at = '2026-12-08T10:00:00.000Z';
    storage.setItem(PROGRESS_KEYS.read, JSON.stringify({ '1': at, '200': at, '2': 'nope' }));
    storage.setItem(
      PROGRESS_KEYS.notes,
      JSON.stringify({ '1:1': { key: '1:1', text: 'ok', updatedAt: at }, '2:2': { key: '2:2', text: '' } }),
    );
    const store = createLocalStore(storage);
    expect(await store.getBookmarks()).toEqual(['1:1', '2:2']);
    expect(await store.getSeenMoments()).toEqual([96, 68]);
    expect(await store.getReadSurahs()).toEqual({ 1: at });
    expect(await store.getNote('1:1')).not.toBeNull();
    expect(await store.getNote('2:2')).toBeNull();
    await store.setBookmark('3:3', true);
    expect(await store.getBookmarks()).toEqual(['1:1', '2:2', '3:3']);
  });

  it('treats invalid mutator input as a no-op', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.setBookmark('1:1', true);
    expect(await store.setBookmark('68:0', true)).toBe(false);
    await store.markMomentSeen(96);
    await store.markMomentSeen(115);
    await store.markSurahRead(1);
    await store.markSurahRead(0);
    await store.saveSession({ surah: 68, ayah: 4, at: '2026-12-08T10:00:00.000Z' });
    await store.saveSession({ surah: 0, ayah: 4, at: 'x' });
    const empty = await store.saveNote('1:1', '');
    expect(empty.text).toBe('');
    expect(await store.getNote('1:1')).toBeNull();
    expect(await store.getBookmarks()).toEqual(['1:1']);
    expect(await store.getSeenMoments()).toEqual([96]);
    expect(Object.keys(await store.getReadSurahs())).toEqual(['1']);
    expect((await store.getLastSession())?.surah).toBe(68);
  });
});

describe('times and late storage', () => {
  it('rejects a goal whose createdAt is not an ISO time, and accepts toISOString output', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    storage.setItem(PROGRESS_KEYS.goal, JSON.stringify({ kind: 'own', createdAt: 'x' }));
    expect(await store.getGoal()).toBeNull();
    storage.setItem(PROGRESS_KEYS.goal, JSON.stringify({ kind: 'own', createdAt: new Date().toISOString() }));
    expect(await store.getGoal()).toMatchObject({ kind: 'own' });
  });

  it('reaches storage that only appears after the store was created', async () => {
    let storage: Storage | null = null;
    const store = createLocalStore(() => storage);
    await store.setBookmark('1:1', true);
    const late = new FakeStorage();
    late.setItem(PROGRESS_KEYS.bookmarks, JSON.stringify(['5:5']));
    storage = late;
    expect(await store.getBookmarks()).toEqual(['1:1']);
    await store.setBookmark('6:6', true);
    expect(await store.getBookmarks()).toEqual(['1:1', '6:6']);
  });
});

describe('latest note', () => {
  const note = (key: string, text: string, updatedAt: string) => ({ key, text, updatedAt });

  it('is null with no notes', async () => {
    expect(await createLocalStore(new FakeStorage()).getLatestNote()).toBeNull();
  });

  it('is the most recently updated note, skipping bad entries', async () => {
    const storage = new FakeStorage();
    storage.setItem(
      PROGRESS_KEYS.notes,
      JSON.stringify({
        '1:1': note('1:1', 'old', '2026-12-01T10:00:00.000Z'),
        '68:4': note('68:4', 'new', '2026-12-08T10:00:00.000Z'),
        '2:2': note('2:2', 'middle', '2026-12-05T10:00:00.000Z'),
        '999:1': note('999:1', 'bad key', '2026-12-09T10:00:00.000Z'),
        '3:3': note('3:3', 'bad time', 'yesterday'),
      }),
    );
    expect((await createLocalStore(storage).getLatestNote())?.key).toBe('68:4');
  });

  it('breaks a tie by the later verse in mushaf order, never by storage order', async () => {
    const storage = new FakeStorage();
    const at = '2026-12-08T10:00:00.000Z';
    storage.setItem(
      PROGRESS_KEYS.notes,
      JSON.stringify({ '2:5': note('2:5', 'b', at), '2:10': note('2:10', 'a', at) }),
    );
    expect((await createLocalStore(storage).getLatestNote())?.key).toBe('2:10');
  });

  it('lists every valid note, for the sync check', async () => {
    const storage = new FakeStorage();
    storage.setItem(
      PROGRESS_KEYS.notes,
      JSON.stringify({
        '1:1': note('1:1', 'first', '2026-12-01T10:00:00.000Z'),
        '68:4': note('68:4', 'second', '2026-12-08T10:00:00.000Z'),
        '999:1': note('999:1', 'bad key', '2026-12-09T10:00:00.000Z'),
      }),
    );
    const keys = (await createLocalStore(storage).getAllNotes()).map((n) => n.key);
    expect(keys.sort()).toEqual(['1:1', '68:4']);
  });

  it('is null again once the only note is deleted', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.saveNote('68:4', 'a line');
    expect((await store.getLatestNote())?.text).toBe('a line');
    await store.deleteNote('68:4');
    expect(await store.getLatestNote()).toBeNull();
  });
});

describe('the goal, written', () => {
  it('saves a goal and clears it with null', async () => {
    const store = createLocalStore(new FakeStorage());
    const goal = { kind: 'months' as const, months: 3, createdAt: new Date().toISOString() };
    await store.setGoal(goal);
    expect(await store.getGoal()).toEqual(goal);
    await store.setGoal(null);
    expect(await store.getGoal()).toBeNull();
  });

  it('stays cleared for the session when storage refuses the removal', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    await store.setGoal({ kind: 'juz', createdAt: new Date().toISOString() });
    storage.failRemoves = true;
    await store.setGoal(null);
    expect(await store.getGoal()).toBeNull();
  });

  it('saves nothing for a goal outside the schema', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.setGoal({ kind: 'months', months: 0, createdAt: new Date().toISOString() });
    expect(await store.getGoal()).toBeNull();
  });
});

describe('juz read', () => {
  it('marks and unmarks a juz with an ISO time', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.markJuzRead(3);
    expect(Object.keys(await store.getReadJuz())).toEqual(['3']);
    expect(new Date((await store.getReadJuz())[3] ?? '').toISOString()).toBe((await store.getReadJuz())[3]);
    await store.unmarkJuzRead(3);
    expect(await store.getReadJuz()).toEqual({});
  });

  it('ignores a juz outside 1 to 30', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.markJuzRead(31);
    await store.markJuzRead(0);
    expect(await store.getReadJuz()).toEqual({});
  });

  it('stays apart from read surahs', async () => {
    const store = createLocalStore(new FakeStorage());
    await store.markSurahRead(2);
    const before = await store.getReadSurahs();
    await store.markJuzRead(2);
    expect(await store.getReadSurahs()).toEqual(before);
    await store.unmarkSurahRead(2);
    expect(Object.keys(await store.getReadJuz())).toEqual(['2']);
  });

  it('reads a corrupt value as nothing read', async () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.juz, '{nope');
    expect(await createLocalStore(storage).getReadJuz()).toEqual({});
  });
});

describe('clearDeviceProgress', () => {
  it('removes every progress key and leaves sync and account keys', () => {
    const storage = new FakeStorage();
    for (const key of Object.values(PROGRESS_KEYS)) storage.setItem(key, '1');
    storage.setItem('rv:v1:sync:x', '1');
    storage.setItem('rv:v1:account:seen', '1');
    clearDeviceProgress(storage);
    expect([...storage.data.keys()].sort()).toEqual(['rv:v1:account:seen', 'rv:v1:sync:x']);
  });

  it("removes Recite's history and mushaf choices, and keeps sync, account and consent", () => {
    const storage = new FakeStorage();
    const kept = [`${SYNC_OFFERED_PREFIX}x`, ACCOUNT_SEEN_KEY, CONSENT_KEY];
    for (const key of [PRACTICE_LOG_KEY, MUSHAF_LAST_PAGE_KEY, MUSHAF_BACKDROP_KEY, ...kept])
      storage.setItem(key, '1');
    clearDeviceProgress(storage);
    expect([...storage.data.keys()]).toEqual(kept);
  });

  it('does nothing without storage', () => {
    expect(() => clearDeviceProgress(null)).not.toThrow();
  });
});

describe('forgetDevice', () => {
  it('clears storage and hands back a store with nothing held in memory either', async () => {
    const storage = new FakeStorage();
    const before = createLocalStore(storage);
    await before.markSurahRead(2);
    await before.saveNote('68:4', 'a line');
    storage.failWrites = true;
    await before.setBookmark('68:4', true);
    expect(await before.getBookmarks()).toEqual(['68:4']);
    storage.failWrites = false;

    const after = forgetDevice(storage);
    expect(await after.getReadSurahs()).toEqual({});
    expect(await after.getAllNotes()).toEqual([]);
    expect(await after.getBookmarks()).toEqual([]);
    expect([...storage.data.keys()]).toEqual([]);
  });

  it('reaches storage through a getter too', async () => {
    const storage = new FakeStorage();
    await createLocalStore(storage).markSurahRead(1);
    const after = forgetDevice(() => storage);
    expect(await after.getReadSurahs()).toEqual({});
  });
});

describe('PREF_LIMITS', () => {
  it('are the bounds the saved sizes are held to', async () => {
    const store = createLocalStore(new FakeStorage());
    const low = await store.setPrefs({ arabicSize: 0, translationSize: 0 });
    expect(low.arabicSize).toBe(PREF_LIMITS.arabicSize.min);
    expect(low.translationSize).toBe(PREF_LIMITS.translationSize.min);
    const high = await store.setPrefs({ arabicSize: 999, translationSize: 999 });
    expect(high.arabicSize).toBe(PREF_LIMITS.arabicSize.max);
    expect(high.translationSize).toBe(PREF_LIMITS.translationSize.max);
  });
});

describe('ambientBackground pref', () => {
  it('defaults to painting, saves plain, and falls back to painting on invalid stored values', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    expect((await store.getPrefs()).ambientBackground).toBe('painting');

    expect((await store.setPrefs({ ambientBackground: 'plain' })).ambientBackground).toBe('plain');
    expect((await store.getPrefs()).ambientBackground).toBe('plain');

    storage.setItem(PROGRESS_KEYS.prefs, JSON.stringify({ theme: 'night', ambientBackground: 'video' }));
    const parsed = await store.getPrefs();
    expect(parsed.ambientBackground).toBe('painting');
    expect(parsed.theme).toBe('night');
  });
});

describe('surahPositions', () => {
  it('stores and reads last ayah per surah, ignoring invalid entries', async () => {
    const storage = new FakeStorage();
    const store = createLocalStore(storage);
    expect(await store.getSurahPositions()).toEqual({});

    await store.saveSurahPosition(18, 45);
    await store.saveSurahPosition(2, 255);
    await store.saveSurahPosition(0, 5);
    await store.saveSurahPosition(115, 5);
    await store.saveSurahPosition(18, 0);

    expect(await store.getSurahPositions()).toEqual({ 18: 45, 2: 255 });

    storage.setItem(PROGRESS_KEYS.surahPositions, JSON.stringify({ '18': 45, '999': 10, '2': -3 }));
    expect(await store.getSurahPositions()).toEqual({ 18: 45 });
  });
});
