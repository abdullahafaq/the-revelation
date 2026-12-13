import { describe, expect, it } from 'vitest';
import { PROGRESS_KEYS } from '../progress/keys.ts';
import { EMPTY_UP_NEXT } from './up-next.ts';
import { readAmbientSaved, writeAmbientSaved } from './up-next-store.ts';

function storageWith(value?: string) {
  const map = new Map(value === undefined ? [] : [[PROGRESS_KEYS.ambient as string, value]]);
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, next: string) => void map.set(key, next),
  };
}

describe('the saved queue', () => {
  it('comes back as it was left', () => {
    const storage = storageWith();
    const saved = {
      upNext: { queue: [36, 67], autoplay: false, order: 'revelation' as const },
      heard: { surah: 2, ayah: 255 },
    };
    writeAmbientSaved(storage, saved);
    expect(readAmbientSaved(storage)).toEqual(saved);
  });

  it('starts empty with nothing saved, or something broken', () => {
    const empty = { upNext: EMPTY_UP_NEXT, heard: null };
    expect(readAmbientSaved(null)).toEqual(empty);
    expect(readAmbientSaved(storageWith('{nope'))).toEqual(empty);
    expect(readAmbientSaved(storageWith('42'))).toEqual(empty);
  });

  it('drops only the bad entries', () => {
    const storage = storageWith('{"queue":[36,0,"x",115,36,1],"autoplay":"yes","heard":{"surah":2}}');
    expect(readAmbientSaved(storage)).toEqual({
      upNext: { ...EMPTY_UP_NEXT, queue: [36, 1] },
      heard: null,
    });
  });
});
