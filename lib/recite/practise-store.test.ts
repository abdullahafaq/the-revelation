import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PRACTISE_PREFS,
  PRACTISE_LAST_KEY,
  PRACTISE_PREFS_KEY,
  readLastPassage,
  readPractisePrefs,
  writeLastPassage,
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
  it('keeps the last passage and the choices', () => {
    const storage = memory();
    const passage = [{ surah: 112, fromAyah: 1, toAyah: 4 }];
    writeLastPassage(passage, storage);
    writePractisePrefs({ ...DEFAULT_PRACTISE_PREFS, method: 'learn', repeats: 5 }, storage);
    expect(readLastPassage(storage)).toEqual(passage);
    expect(readPractisePrefs(storage)).toMatchObject({ method: 'learn', repeats: 5 });
  });

  it('survives damaged storage, one field at a time', () => {
    const storage = memory();
    storage.setItem(PRACTISE_LAST_KEY, '[]');
    storage.setItem(PRACTISE_PREFS_KEY, '{"method":"shout","hideTranslation":true}');
    expect(readLastPassage(storage)).toBeNull();
    expect(readPractisePrefs(storage)).toEqual({ ...DEFAULT_PRACTISE_PREFS, hideTranslation: true });
    storage.setItem(PRACTISE_PREFS_KEY, 'not json');
    expect(readPractisePrefs(storage)).toEqual(DEFAULT_PRACTISE_PREFS);
  });
});
