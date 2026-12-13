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
  /** The local day "Not today" was pressed on Today's Revise card. */
  reviseHidden: 'rv:v1:revisehidden',
  /** Ambient's queue, autoplay choice and last place, apart from the reader's own place (D-168). */
  ambient: 'rv:v1:ambient',
} as const;
