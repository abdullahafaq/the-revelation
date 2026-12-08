import { z } from 'zod';

// Shapes of every file in content/ (docs/CONTENT.md). Strict objects, so a typo'd field fails
// `pnpm content:check` instead of being silently ignored. Cross-file references (image keys,
// chapter ids, dua ids, verse ranges) are checked in references.ts.

const text = z.string().trim().min(1);
const source = text;
const status = z.enum(['draft', 'reviewed']);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use kebab-case');
const imageKey = z
  .string()
  .regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, 'use dotted kebab-case, e.g. scene.hira-night');
/** Shape only; whether the surah and ayahs exist is checked against QF metadata. */
const verseKey = z.string().regex(/^\d{1,3}:\d{1,3}(?:-\d{1,3})?$/, 'write verse keys like 68:4 or 68:1-7');
const surahNumber = z.int().min(1).max(114);

export const siteSchema = z.strictObject({
  name: text,
  tagline: text,
  description: text,
  url: z.url({ protocol: /^https$/ }),
  /** Each id needs a label at nav.<id> in copy/en.json; icon is a name from components/ui/Icon. */
  nav: z.array(z.strictObject({ id, href: z.string().startsWith('/'), icon: id })).min(1),
  /** Where the nav's search button goes; the ⌘K palette replaces it in M5. */
  search: z.strictObject({ href: z.string().startsWith('/') }),
  /** Each id needs a label at footer.<id> in copy/en.json. */
  footerLinks: z
    .array(
      z.strictObject({ id, href: z.string().regex(/^(\/|https:\/\/)/, 'use a /path or an https:// URL') }),
    )
    .min(1),
  /** Shows the Sign in links (landing nav and the Quran ID note). Off until Quran ID sign-in lands (M5). */
  signIn: z.boolean(),
  /** Surah pages built at deploy (D-015); every other surah renders on its first visit. */
  prerenderSurahs: z.array(surahNumber).min(1),
  /** Quran Foundation resource ids, checked against the live API by `pnpm qf:smoke`. */
  quran: z.strictObject({
    /** An id from QF /resources/translations (docs/ARCHITECTURE.md lists the ones we use). */
    translationId: z.int().positive(),
    /** An id from QF /resources/tafsirs. */
    tafsirId: z.int().positive(),
    /** A chapter-reciter id (QF /resources/chapter_reciters, not /resources/recitations). */
    defaultReciterId: z.int().positive(),
  }),
});

export const surahSchema = z.strictObject({
  number: surahNumber,
  status,
  /** The one sentence on cards. */
  line: text,
  /** A few words after the surah's name, e.g. on Today's "surah of the day". */
  short: text.optional(),
  chapter: z.int().min(1),
  image: imageKey,
  /** "The story behind it": paragraphs, each with its own source. */
  behind: z.array(z.strictObject({ text, source, verses: verseKey.optional() })),
  /** The Moment: the scene of the revelation, for the surahs that have one. */
  moment: z
    .strictObject({
      place: text,
      year: text,
      stage: text,
      happening: text,
      known: z.boolean(),
      highlight: verseKey,
      listen: z.array(text).min(1),
      prompt: text,
    })
    .optional(),
});

const chapterSchema = z.strictObject({
  id: z.int().min(1),
  status,
  title: text,
  short: text.optional(),
  years: text,
  /** Year bounds used to place surahs on the road (end is exclusive). */
  start: z.number(),
  end: z.number(),
  arabic: text,
  calligraphy: imageKey,
  scene: imageKey,
  storyPart: z.int().min(1),
  line: text,
});
export const chaptersSchema = z.array(chapterSchema).min(1);

const storyStepSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('step'), heading: text, text, source, verses: verseKey.optional() }),
  z.strictObject({
    kind: z.literal('ayah'),
    verses: verseKey,
    context: text.optional(),
    source: source.optional(),
  }),
  z.strictObject({
    kind: z.literal('map'),
    stop: z.int().min(0),
    heading: text,
    text,
    source,
    verses: verseKey.optional(),
  }),
]);

const storyPartSchema = z.strictObject({
  part: z.int().min(1),
  status,
  title: text,
  years: text,
  place: text,
  stop: text,
  calligraphy: imageKey,
  scene: imageKey,
  surahs: z.array(surahNumber).min(1),
  intro: text,
  /** A primary source to read further, e.g. a sunnah.com hadith. */
  link: z.url({ protocol: /^https$/ }).optional(),
  keyAyah: verseKey,
  steps: z.array(storyStepSchema).min(1),
});
export const storyPartsSchema = z.array(storyPartSchema).min(1);

const occasionSchema = z.strictObject({ kind: z.enum(['story', 'about']), text, source });

export const feelingSchema = z.strictObject({
  slug: id,
  status,
  label: text,
  arabic: text,
  line: text,
  steps: z.array(z.strictObject({ verses: verseKey, occasion: occasionSchema })).length(3),
  dua: z.strictObject({
    verses: verseKey,
    who: text,
    context: text,
    /** The same dua's id in duas.json, when it's there, so the card can link to it. */
    link: id.optional(),
  }),
});
export const feelingsIndexSchema = z.array(id).min(1);

export const duasSchema = z.strictObject({
  duas: z
    .array(
      z.strictObject({
        id,
        status,
        verses: verseKey,
        title: text,
        who: text,
        when: text,
        note: text,
        /** Where the note's story comes from. Every note needs one before review. */
        source: source.optional(),
        /** Listed under a need only, not on the people's timeline. */
        needsOnly: z.boolean().optional(),
      }),
    )
    .min(1),
  needs: z.array(z.strictObject({ id, label: text, chip: text, line: text, duas: z.array(id).min(1) })),
  people: z.array(
    z.strictObject({
      id,
      name: text,
      arabic: text,
      line: text,
      duas: z.array(id).min(1),
      /** The "Those who stood with them" heading goes before this person. */
      startsSupporters: z.boolean().optional(),
      also: z.array(id).optional(),
      /** Adds ﷺ after the Arabic name. */
      salutation: z.boolean().optional(),
    }),
  ),
});

const imageSchema = z.strictObject({
  src: z.string().startsWith('/images/'),
  /** The 9:16 version of a 16:9 scene, for narrow screens. */
  portrait: z.string().startsWith('/images/').optional(),
  width: z.int().positive(),
  height: z.int().positive(),
  /** The colour at the top of a painting, shown behind it until it loads so hero text stays readable. */
  base: z
    .string()
    .regex(/^#[0-9a-f]{6}$/, 'write a 6-digit lowercase hex colour, e.g. #101c2c')
    .optional(),
  alt: text,
  /** CSS object-position, e.g. "50% 40%". */
  focal: z.string().optional(),
});
export const imagesSchema = z.record(imageKey, imageSchema);

export const copySchema = z.record(z.string(), z.record(z.string(), text));

export const revelationOrderSchema = z.array(surahNumber).length(114);

export type Site = z.infer<typeof siteSchema>;
export type SurahStory = z.infer<typeof surahSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type StoryPart = z.infer<typeof storyPartSchema>;
export type Feeling = z.infer<typeof feelingSchema>;
export type DuasFile = z.infer<typeof duasSchema>;
export type ImageEntry = z.infer<typeof imageSchema>;
