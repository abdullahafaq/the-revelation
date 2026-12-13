import { parseVerseKey } from '../quran/verse-key.ts';

export interface SavedPlace {
  surah: number;
  ayah: number;
}

/**
 * Where this device stopped reading, from the raw value the device store keeps under
 * `PROGRESS_KEYS.session`; null for nothing, or anything malformed. Read by hand, not through the
 * store, so the landing page doesn't load zod and knows the answer before its nav is drawn.
 */
export function parseSavedPlace(raw: string | null): SavedPlace | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || !('surah' in value) || !('ayah' in value)) return null;
    const verse = parseVerseKey(`${value.surah}:${value.ayah}`);
    return verse && { surah: verse.surah, ayah: verse.from };
  } catch {
    return null;
  }
}
