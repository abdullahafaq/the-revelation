import type { Note } from '../progress/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';

export interface LatestNote {
  note: Note;
  surah: number;
  ayah: number;
}

/** The most recently updated note with a verse we can name; ties go to the later verse (as Today's). */
export function latestNote(notes: readonly Note[]): LatestNote | null {
  let best: LatestNote | null = null;
  for (const note of notes) {
    const range = parseVerseKey(note.key);
    if (!range) continue;
    const candidate = { note, surah: range.surah, ayah: range.from };
    if (best === null) {
      best = candidate;
      continue;
    }
    const newer = note.updatedAt > best.note.updatedAt;
    const tied = note.updatedAt === best.note.updatedAt;
    const later =
      candidate.surah > best.surah || (candidate.surah === best.surah && candidate.ayah > best.ayah);
    if (newer || (tied && later)) best = candidate;
  }
  return best;
}
