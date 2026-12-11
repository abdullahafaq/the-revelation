import 'server-only';
import { z } from 'zod';

// Raw QF User API shapes, written from QF's OpenAPI spec. Only the fields we use are listed;
// z.object drops the rest. They never leave lib/qf: user.ts maps them to slim views.
// QF's spec gives its optional fields as a value or null, so every field we can do without is
// `nullish` and read back as undefined.

const missingAsUndefined = <T>(value: T | null | undefined): T | undefined => value ?? undefined;

const optionalString = z.string().nullish().transform(missingAsUndefined);
const optionalBoolean = z.boolean().nullish().transform(missingAsUndefined);
const optionalNumber = z.number().nullish().transform(missingAsUndefined);

const pagination = z.object({
  endCursor: optionalString,
  hasNextPage: optionalBoolean,
});

const page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pagination: pagination.nullish().transform(missingAsUndefined) });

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
    chapterNumber: z.int().min(1).nullish(),
    verseNumber: z.int().min(1).nullish(),
  }),
);

// A note on no verse (one on a reflection, say) has no ranges; mappable() drops it.
const note = z.object({
  id: z.string(),
  updatedAt: z.string(),
  body: z.string(),
  ranges: z.array(z.string()).nullish().transform(missingAsUndefined),
});
export type RawNote = z.infer<typeof note>;
export const notesPage = page(note);
export const noteResponse = envelope(note);

/** Write answers whose content we never read. */
export const anyResponse = z.looseObject({});

/** Only what finding the goal needs, so a null or a new field elsewhere in the plan can't break it. */
export const goalResponse = envelope(z.object({ hasGoal: z.boolean(), goalId: optionalString }));

export const activityPage = page(
  z.object({
    date: z.string(),
    progress: optionalNumber,
    versesRead: optionalNumber,
    pagesRead: optionalNumber,
    secondsRead: optionalNumber,
  }),
);

// A group QF holds in another shape (an id as a string, say) reads as unset rather than failing the
// whole answer: preferences only ever fill in defaults.
const reciterId = z.coerce.number().int().positive().optional().catch(undefined);

export const preferencesResponse = envelope(
  z.object({
    theme: z.object({ type: z.string() }).optional().catch(undefined),
    reading: z.object({ isReadingByRevelationOrder: z.boolean().optional() }).optional().catch(undefined),
    audio: z.object({ reciter: reciterId }).optional().catch(undefined),
    translations: z
      .object({ selectedTranslations: z.array(z.coerce.number().int().positive()).optional() })
      .optional()
      .catch(undefined),
  }),
);

// Collections (quran.com's bookmark folders). `bookmarksCount` and `count` both appear in QF's spec.
const collection = z.object({
  id: z.string(),
  name: z.string(),
  isDefault: optionalBoolean,
  bookmarksCount: optionalNumber,
  count: optionalNumber,
});
export type RawCollection = z.infer<typeof collection>;
export const collectionsPage = page(collection);
export const collectionResponse = envelope(collection);
export const collectionItemsPage = z.object({
  data: z.object({ bookmarks: z.array(bookmark) }),
  pagination: pagination.nullish().transform(missingAsUndefined),
});
export const bookmarkCollectionIds = envelope(z.array(z.string()));
