import 'server-only';
import { z } from 'zod';
import { GOAL_MONTHS_MAX, GOAL_MONTHS_MIN } from '../goals/qf-goal.ts';
import { ACTIVITY_RANGES_MAX, ACTIVITY_SECONDS_MAX } from '../progress/activity-limits.ts';
import { FOLDER_NAME_MAX, NOTE_MAX, NOTE_MIN } from '../progress/note-limits.ts';
import { getChapterMeta } from '../quran/chapters.ts';
import { parseVerseKey, verseKeyProblem } from '../quran/verse-key.ts';

// What the browser may send to /api/user/*. Checked here, so junk never reaches QF.

const ayahCounts: ReadonlyMap<number, number> = new Map(
  getChapterMeta().map((chapter) => [chapter.number, chapter.versesCount]),
);

/**
 * `68:4` or `2:255-257`, inside the surah, in its one canonical spelling (`068:004` and `68:4-4` are
 * `68:4`), so QF and the store see the same key for the same verse.
 */
export const verseKey = z.string().transform((key, ctx) => {
  const range = verseKeyProblem(key, ayahCounts) === null ? parseVerseKey(key) : null;
  if (!range) {
    ctx.addIssue({ code: 'custom', message: 'not a verse key' });
    return z.NEVER;
  }
  const start = `${range.surah}:${range.from}`;
  return range.to === range.from ? start : `${start}-${range.to}`;
});

/** Bookmarks are of one ayah. */
export const singleVerseKey = verseKey.refine((key) => !key.includes('-'));

export const bookmarkBody = z.object({ key: singleVerseKey });

export const noteBody = z.object({ key: verseKey, text: z.string().trim().min(NOTE_MIN).max(NOTE_MAX) });

/** Where the reader is: a real surah and an ayah inside it. */
export const positionBody = z
  .object({ surah: z.int().min(1), ayah: z.int().min(1) })
  .refine(({ surah, ayah }) => ayah <= (ayahCounts.get(surah) ?? 0));

/** Reading to credit to today: active seconds, and the ayahs read, each range inside one real surah. */
export const activityBody = z.object({
  seconds: z.int().min(1).max(ACTIVITY_SECONDS_MAX),
  ranges: z.array(verseKey).min(1).max(ACTIVITY_RANGES_MAX),
});

/** The shared reading goals Quran ID can hold; a goal of the reader's own stays on the device. */
export const goalBody = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('surah') }),
  z.object({ kind: z.literal('juz') }),
  z.object({ kind: z.literal('months'), months: z.int().min(GOAL_MONTHS_MIN).max(GOAL_MONTHS_MAX) }),
]);

/** One reciter or translation chosen in the reader; the route checks the site offers it. */
export const preferenceBody = z
  .object({ reciterId: z.int().positive().optional(), translationId: z.int().positive().optional() })
  .refine(({ reciterId, translationId }) => reciterId !== undefined || translationId !== undefined);

export const folderBody = z.object({ name: z.string().trim().min(1).max(FOLDER_NAME_MAX) });

/** QF's collection ids are cuids; anything else never reaches QF. */
export const folderId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
