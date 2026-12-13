import { describe, expect, it } from 'vitest';
import { PROGRESS_KEYS } from './keys.ts';
import { createLocalStore } from './local-store.ts';
import { parseSavedPlace } from './saved-place.ts';

describe('parseSavedPlace', () => {
  it('reads what the device store saves', async () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
    } as unknown as Storage;
    await createLocalStore(storage).saveSession({ surah: 2, ayah: 255, at: '2026-12-13T10:00:00.000Z' });
    expect(parseSavedPlace(kept.get(PROGRESS_KEYS.session) ?? null)).toEqual({ surah: 2, ayah: 255 });
  });

  it('is null for nothing or anything malformed', () => {
    const raws = [
      null,
      '',
      'null',
      '{}',
      '[]',
      '{"surah":2}',
      '{"surah":115,"ayah":1}',
      '{"surah":2,"ayah":0}',
    ];
    for (const raw of raws) expect(parseSavedPlace(raw)).toBeNull();
    expect(parseSavedPlace('{"surah":2,"ayah":"1-3x"}')).toBeNull();
  });
});
