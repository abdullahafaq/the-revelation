import { describe, expect, it } from 'vitest';
import {
  addPractiseDay,
  DEFAULT_PRACTISE_PREFS,
  PRACTISE_LAST_KEY,
  PRACTISE_PREFS_KEY,
  practiseWeek,
  readLastPractice,
  readPractisePrefs,
  writeLastPractice,
  writePractisePrefs,
} from './practise-store.ts';

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  } as unknown as Storage;
}

describe('practise store', () => {
  it('keeps the last practice and the choices', () => {
    const storage = memory();
    const last = {
      passage: [{ surah: 112, fromAyah: 1, toAyah: 4 }],
      method: 'learn' as const,
      reached: 3,
      done: false,
    };
    writeLastPractice(last, storage);
    writePractisePrefs({ ...DEFAULT_PRACTISE_PREFS, repeats: 5 }, storage);
    expect(readLastPractice(storage)).toEqual(last);
    expect(readPractisePrefs(storage)).toMatchObject({ repeats: 5 });
  });

  it('reads a passage saved before the place was kept', () => {
    const storage = memory();
    const passage = [{ surah: 112, fromAyah: 1, toAyah: 4 }];
    storage.setItem(PRACTISE_LAST_KEY, JSON.stringify(passage));
    expect(readLastPractice(storage)).toEqual({ passage, method: 'memory', reached: 1, done: false });
  });

  it("adds up each day's verses and shows the week from Monday", () => {
    const storage = memory();
    addPractiseDay(9, new Date(2026, 11, 6, 12), storage);
    addPractiseDay(7, new Date(2026, 11, 7, 12), storage);
    addPractiseDay(4, new Date(2026, 11, 13, 1), storage);
    const days = addPractiseDay(3, new Date(2026, 11, 13, 23), storage);
    expect(practiseWeek(days, new Date(2026, 11, 13, 23))).toEqual({
      practised: [true, false, false, false, false, false, true],
      verses: 14,
    });
  });

  it('survives damaged storage, one field at a time', () => {
    const storage = memory();
    storage.setItem(PRACTISE_LAST_KEY, '[]');
    storage.setItem(PRACTISE_PREFS_KEY, '{"visibility":"shout","hideTranslation":true}');
    expect(readLastPractice(storage)).toBeNull();
    expect(readPractisePrefs(storage)).toEqual({ ...DEFAULT_PRACTISE_PREFS, hideTranslation: true });
    storage.setItem(PRACTISE_PREFS_KEY, 'not json');
    expect(readPractisePrefs(storage)).toEqual(DEFAULT_PRACTISE_PREFS);
  });
});
