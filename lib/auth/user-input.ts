import 'server-only';
import { z } from 'zod';
import { getChapterMeta } from '../quran/chapters.ts';
import { parseVerseKey, verseKeyProblem } from '../quran/verse-key.ts';

// What the browser may send to /api/user/*. Checked here, so junk never reaches QF.

/** QF's own limits on a note's body. */
const NOTE_MIN = 6;
const NOTE_MAX = 10_000;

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
