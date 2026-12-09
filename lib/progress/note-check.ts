import { NOTE_MIN, noteLength } from './note-limits.ts';

/**
 * Why a note can't be saved yet. Both stores ask for the same minimum, so a note written while
 * signed out can still go across to Quran ID later.
 */
export function noteProblem(text: string): 'empty' | 'short' | null {
  const length = noteLength(text);
  if (length === 0) return 'empty';
  return length < NOTE_MIN ? 'short' : null;
}
