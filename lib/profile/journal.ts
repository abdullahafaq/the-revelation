import type { Note } from '../progress/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';

/** The surah a note belongs to; a range (`2:255-257`) belongs to the surah it starts in. */
function surahOf(note: Note): number | null {
  return parseVerseKey(note.key)?.surah ?? null;
}

/** The notes to show, newest first; a note whose key isn't a verse can't be opened, so it is left out. */
export function journalEntries(notes: readonly Note[], filter: 'all' | number): Note[] {
  return notes
    .flatMap((note) => {
      const range = parseVerseKey(note.key);
      return range && (filter === 'all' || range.surah === filter) ? [{ note, range }] : [];
    })
    .sort(
      (a, b) =>
        b.note.updatedAt.localeCompare(a.note.updatedAt) ||
        a.range.surah - b.range.surah ||
        a.range.from - b.range.from,
    )
    .map(({ note }) => note);
}

/** The surahs that have a note, ascending, for the filter. */
export function journalSurahs(notes: readonly Note[]): number[] {
  const surahs = new Set<number>();
  for (const note of notes) {
    const surah = surahOf(note);
    if (surah !== null) surahs.add(surah);
  }
  return [...surahs].sort((a, b) => a - b);
}

export function withoutNote(notes: readonly Note[], key: string): Note[] {
  return notes.filter((note) => note.key !== key);
}
