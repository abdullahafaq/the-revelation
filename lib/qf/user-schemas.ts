import 'server-only';
import { z } from 'zod';

// Raw QF User API shapes, written from QF's OpenAPI spec. Only the fields we use are listed;
// z.object drops the rest. They never leave lib/qf: user.ts maps them to slim views.

const pagination = z.object({
  endCursor: z.string().optional(),
  hasNextPage: z.boolean().optional(),
});

const page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pagination: pagination.optional() });

const envelope = <T extends z.ZodType>(data: T) => z.object({ data });

const bookmark = z.object({
  id: z.string(),
  type: z.string(),
  key: z.int(),
  verseNumber: z.int().nullish(),
});
export const bookmarksPage = page(bookmark);
export const bookmarkResponse = envelope(bookmark);

export const sessionsPage = page(
  z.object({
    updatedAt: z.string(),
    chapterNumber: z.int().min(1).optional(),
    verseNumber: z.int().min(1).optional(),
  }),
);

const note = z.object({
  id: z.string(),
  updatedAt: z.string(),
  body: z.string(),
  ranges: z.array(z.string()).optional(),
});
export type RawNote = z.infer<typeof note>;
export const notesPage = page(note);
export const noteResponse = envelope(note);

/** Write answers whose content we never read. */
export const anyResponse = z.looseObject({});

const optionalNumber = z.number().optional();

export const goalResponse = envelope(
  z.object({
    hasGoal: z.boolean(),
    goalId: z.string().optional(),
    date: z.string().optional(),
    progress: optionalNumber,
    pagesRead: optionalNumber,
    dailyTargetPages: optionalNumber,
  }),
);

export const activityPage = page(
  z.object({
    date: z.string(),
    progress: optionalNumber,
    versesRead: optionalNumber,
    pagesRead: optionalNumber,
    secondsRead: optionalNumber,
  }),
);

export const preferencesResponse = envelope(
  z.object({
    theme: z.object({ type: z.string() }).optional(),
    reading: z.object({ isReadingByRevelationOrder: z.boolean().optional() }).optional(),
  }),
);
