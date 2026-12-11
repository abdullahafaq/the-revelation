/**
 * Where this device keeps a signed-out reader's progress. Kept apart from the store so a page that
 * only needs to know whether anything is kept (the landing's welcome check) doesn't load zod.
 */
export const PROGRESS_KEYS = {
  prefs: 'rv:v1:prefs',
  bookmarks: 'rv:v1:bookmarks',
  session: 'rv:v1:session',
  notes: 'rv:v1:notes',
  read: 'rv:v1:read',
  goal: 'rv:v1:goal',
  juz: 'rv:v1:juz',
  moments: 'rv:v1:moments',
  surahPositions: 'rv:v1:positions',
} as const;
