// Quran ID's limits on a note's body. One place, so the editor, both stores, the sync plan and the
// server's own check (lib/auth/user-input.ts) can never disagree about what will be accepted.

export const NOTE_MIN = 6;
export const NOTE_MAX = 10_000;

/** A note's length as Quran ID counts it: characters, not UTF-16 units, after trimming. */
export function noteLength(text: string): number {
  return [...text.trim()].length;
}

/** Whether Quran ID would keep this note; one it would refuse is never sent. */
export function fitsQuranId(text: string): boolean {
  const length = noteLength(text);
  return length >= NOTE_MIN && length <= NOTE_MAX;
}

/** quran.com caps a collection name at 255; ours is shorter so a folder fits its chip. */
export const FOLDER_NAME_MAX = 60;
