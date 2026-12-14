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
  /** Who our emails come from; its domain is verified in Resend (D-175). */
  emailFrom: z.email(),
  /** The ayah in the welcome email; its words come from QF when it is sent. */
  welcomeAyah: verseKey,
  /** QF's site, linked from the font credit QF's terms ask for (D-029). */
  quranFoundationUrl: z.url({ protocol: /^https$/ }),
  /** Each id needs a label at nav.<id> in copy/en.json; icon is a name from components/ui/Icon. */
  nav: z
    .array(
      z.strictObject({
        id,
        href: z.string().startsWith('/'),
        icon: id,
        children: z.array(z.string().startsWith('/')).min(1).optional(),
      }),
    )
    .min(1),
  /** Where the nav's search button goes; the ⌘K palette replaces it in M5. */
  search: z.strictObject({ href: z.string().startsWith('/') }),
  /** The footer's link columns. Each group and link id needs a label at footer.<id> in copy/en.json. */
  footerGroups: z
    .array(
      z.strictObject({
        id,
        links: z
          .array(
            z.strictObject({
              id,
              href: z.string().regex(/^(\/|https:\/\/|mailto:)/, 'use a /path, https:// URL, or mailto:'),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
  /** Each app page's painted hero: a scene key in images.json (its 9:16 version is used on phones). */
  heroes: z.strictObject({
    quran: imageKey,
    feelings: imageKey,
    duas: imageKey,
    duasCalligraphy: imageKey,
    theyAsk: imageKey,
    profile: imageKey,
    /** Behind the footer, dim, on every page but the landing (which paints its own). */
    footer: imageKey,
  }),
  /** Shows the Sign in links (landing nav and the Quran ID note). Off until Quran ID sign-in lands (M5). */
  signIn: z.boolean(),
  /** Google Tag Manager container (D-080); omit to load no analytics. */
  googleTagId: z
    .string()
    .regex(/^GTM-[A-Z0-9]+$/)
    .optional(),
  /** Quran Foundation resource ids, checked against the live API by `pnpm qf:smoke`. */
  quran: z
    .strictObject({
      /** An id from QF /resources/translations (docs/ARCHITECTURE.md lists the ones we use). */
      translationId: z.int().positive(),
      /** Ayahs about the Quran itself, shown (text from QF) while Recite's listener downloads. */
      reciteWaitAyahs: z.array(verseKey).min(1),
      /** The paintings a reader can put behind the Recite mushaf (plus Plain); the first is the default. */
      mushafBackdrops: z
        .array(z.strictObject({ id: z.string().regex(/^[a-z]+$/), image: z.string() }))
        .min(1),
      /** Which of those paintings ambient's "Time of day" scene shows in each part of the day (D-167). */
      ambientDayScenes: z.strictObject({
        dawn: z.string(),
        day: z.string(),
        sunset: z.string(),
        night: z.string(),
      }),
      /** The translations the surah reader offers, the default included (D-086). */
      translations: z
        .array(z.strictObject({ id: z.int().positive(), name: z.string().min(1) }))
        .min(1)
        .refine((list) => new Set(list.map((t) => t.id)).size === list.length, {
          message: 'translation ids must be unique',
        }),
      /** Ordered translation ids shown in "Compare translations" (D-141). */
      compareTranslations: z.array(z.int().positive()).min(1).default([20, 85, 84]),
      /** An id from QF /resources/tafsirs. */
      tafsirId: z.int().positive(),
      /** A chapter-reciter id (QF /resources/chapter_reciters, not /resources/recitations). */
      defaultReciterId: z.int().positive(),
      /** Chapter-reciter ids left out of the reader, e.g. timings that belong to another reciter (D-033). */
      hiddenReciters: z.array(z.int().positive()),
      /** Chapter-reciter ids marked "Calm" inside Ambient mode only (checked against QF chapter_reciters). */
      calmReciters: z.array(z.int().positive()).default([]),
      /** The verse on quran.com, for the verse menu's "Open on Quran.com"; `{surah}` and `{ayah}` are filled in. */
      quranComVerseUrl: z.url({ protocol: /^https$/ }),
    })
    .refine(
      (quran) =>
        Object.values(quran.ambientDayScenes).every((id) => quran.mushafBackdrops.some((b) => b.id === id)),
      { message: 'each must be the id of a mushaf backdrop', path: ['ambientDayScenes'] },
    )
    .refine((quran) => quran.translations.some((t) => t.id === quran.translationId), {
      message: 'the default translation must be in the list',
      path: ['translations'],
    })
    .refine((quran) => !quran.hiddenReciters.includes(quran.defaultReciterId), {
      message: 'the default reciter cannot be hidden',
      path: ['defaultReciterId'],
    })
    .refine((quran) => quran.calmReciters.every((id) => !quran.hiddenReciters.includes(id)), {
      message: 'a calm reciter cannot be hidden',
      path: ['calmReciters'],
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

const juzNumber = z.int().min(1).max(30);

/** A stretch of the juz road: juz j0 to j1 under one painting (content/journey/stretches.json). */
const stretchSchema = z.strictObject({
  id: z.int().min(1),
  j0: juzNumber,
  j1: juzNumber,
  /** The surahs its subtitle runs between ("Al-Fatihah to An-Nisa"); QF gives their names. */
  fromSurah: surahNumber,
  toSurah: surahNumber,
  scene: imageKey,
});
export const stretchesSchema = z.array(stretchSchema).min(1);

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
  /** What the key ayah is shown with on the ending, like an ayah step's context and source. */
  keyAyahContext: text.optional(),
  keyAyahSource: source.optional(),
  /** The clause of a single-ayah key ayah the ending shows: QF's 1-based word positions. */
  keyAyahWords: z
    .strictObject({ from: z.int().min(1), to: z.int().min(1) })
    .refine((w) => w.from <= w.to, 'from must not come after to')
    .optional(),
  /** The translation sentence of that clause: 0-based `index` of `of` sentences in QF's text. */
  keyAyahSentence: z
    .strictObject({ index: z.int().min(0), of: z.int().min(1) })
    .refine((s) => s.index < s.of, 'index must be below of')
    .optional(),
  steps: z.array(storyStepSchema).min(1),
});
const storyPartChecked = storyPartSchema.refine(
  (p) =>
    (p.keyAyahWords === undefined) === (p.keyAyahSentence === undefined) &&
    (p.keyAyahWords === undefined || !p.keyAyah.includes('-')),
  'keyAyahWords and keyAyahSentence go together, on a single-ayah keyAyah',
);
export const storyPartsSchema = z.array(storyPartChecked).min(1);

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
  /** A 900px wide version of a 16:9 scene, for small cards. */
  card: z.string().startsWith('/images/').optional(),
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
const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'write times as HH:MM');

/** Today's choices: which painting and greeting go with the time of day, the season's surahs, the story-of-the-day order. */
export const todaySchema = z.strictObject({
  /** BCP 47 locale for Today's date line (the Hijri half uses its Umm al-Qura calendar). */
  dateLocale: text,
  /** Each period runs from its `from` to the next one's; the last wraps past midnight. `ink` is the hero text on that painting. */
  periods: z
    .array(
      z.strictObject({
        id: z.enum(['dawn', 'day', 'evening', 'night']),
        from: clockTime,
        scene: imageKey,
        ink: z.enum(['light', 'dark']),
      }),
    )
    .min(1),
  /** Same rule as periods; `copy` is a key in the copy file's `today` group. */
  // At most six: the hero's CSS has a rule per greeting (components/today/TodayHero.module.css).
  greetings: z
    .array(z.strictObject({ from: clockTime, copy: text }))
    .min(1)
    .max(6),
  /** Ramadan's countdown card shows from this many days before the first night. */
  countdownDays: z.int().min(1).max(355),
  fridaySurah: surahNumber,
  countdownSurah: surahNumber,
  /** Surahs with a Moment, picked one per day of the year in this order. */
  storyOfDay: z.array(surahNumber).min(1),
  /** The "How are you feeling?" chips, in order: slugs in feelings/index.json. */
  feelings: z.array(id).min(1),
  /** The painting behind the season card and the Ramadan journey road. */
  seasonScene: imageKey,
  /** "What stayed with you from …?" when there is no note and no last session. */
  reflectSurah: surahNumber,
  links: z.strictObject({ journey: text, feeling: text.regex(/\{slug\}/, 'needs {slug}') }),
});
export type TodayContent = z.infer<typeof todaySchema>;

export const imagesSchema = z.record(imageKey, imageSchema);

export const copySchema = z.record(z.string(), z.record(z.string(), text));

/** The error pages' own small copy file (lib/content/errors.ts). */
export const errorsSchema = z.strictObject({
  siteName: text,
  report: z.strictObject({
    label: text,
    to: z.string().startsWith('mailto:'),
    subject: text,
    body: text,
  }),
  site: z.strictObject({ title: text, body: text, retry: text, home: text }),
});

const shortcutItemSchema = z.strictObject({
  keys: z.array(text).min(1),
  labelKey: z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'a key under "shortcuts" in copy/en.json'),
});

export const shortcutsSchema = z.strictObject({
  reader: z.array(shortcutItemSchema).min(1),
  ambient: z.array(shortcutItemSchema).min(1),
  mushaf: z.array(shortcutItemSchema).min(1),
});

export const revelationOrderSchema = z.array(surahNumber).length(114);

/** Points at the words of QF's text that make a juz's traditional name; the text itself is never ours. */
export const juzNamesSchema = z
  .array(
    z.strictObject({
      juz: z.int().min(1).max(30),
      /** One ayah, e.g. "2:142"; the name is read from it. */
      nameFrom: z.string().regex(/^\d{1,3}:\d{1,3}$/, 'write one ayah, like 2:142'),
      /** 1-based position of the name's first word in that ayah. */
      word: z.int().positive(),
      /** How many words the name spans; 1 when left out. */
      words: z.int().positive().optional(),
      transliteration: text,
    }),
  )
  .length(30)
  .refine((names) => names.every((n, i) => n.juz === i + 1), 'juz must be 1–30 in order');

export type Site = z.infer<typeof siteSchema>;
export type SurahStory = z.infer<typeof surahSchema>;
export type JuzName = z.infer<typeof juzNamesSchema>[number];
export type Chapter = z.infer<typeof chapterSchema>;
export type Stretch = z.infer<typeof stretchSchema>;
export type StoryPart = z.infer<typeof storyPartSchema>;
export type Feeling = z.infer<typeof feelingSchema>;
export type DuasFile = z.infer<typeof duasSchema>;
export type ImageEntry = z.infer<typeof imageSchema>;

const objectPosition = z.string().regex(/^\d{1,3}% \d{1,3}%$/, 'write a position like "50% 50%"');

/** How one story part is staged over its painting (content/story/stage.json). */
const stageEntrySchema = z.strictObject({
  part: z.int().min(1),
  /** A pale, sunlit painting: its text needs a warm, wider shade than the night ones (D-157). */
  daylight: z.literal(true).optional(),
  /** The painting's object-position on the opener and the other full-width screens. */
  pos: objectPosition,
  /** Its object-position while a step panel is open, and its zoom then. */
  stepPos: objectPosition,
  stepScale: z.number().min(1).max(2),
  /** Its object-position on narrow screens. */
  mobilePos: objectPosition,
  /** The year the part sits at on the timeline. */
  mark: z.int().min(1),
});
export const stageSchema = z.array(stageEntrySchema).min(1);
export type StageEntry = z.infer<typeof stageEntrySchema>;

const mediaKey = z.string().regex(/^video\.[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use video.kebab-case');
const copyKey = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'a key under "landing" in copy/en.json');

/** content/media.json: videos, registered like images (key → file). */
export const mediaSchema = z.record(
  mediaKey,
  z.strictObject({
    src: z.string().regex(/^\/video\/[a-z0-9-]+\.mp4$/, 'a /video/*.mp4 path in public/'),
    type: z.literal('video/mp4'),
    width: z.int().positive(),
    height: z.int().positive(),
    /** Where the file came from and how it was cut, for whoever replaces it. */
    note: text,
  }),
);

/** content/landing.json: what the landing page shows, by reference to other content. */
export const landingSchema = z.strictObject({
  /** Where the landing page's calls to action go. Sign in shows only when site.json says so. */
  links: z.strictObject({
    openApp: z.string().startsWith('/'),
    beginReading: z.string().startsWith('/'),
    walkYears: z.string().startsWith('/'),
    signIn: z.string().startsWith('/'),
  }),
  hero: z.strictObject({
    still: imageKey,
    word: imageKey,
    bismillah: imageKey,
  }),
  /**
   * The surah whose story the "story behind it" card cycles through (needs a moment), and the
   * first step's title for it; `{year}` is filled from the surah's moment.
   */
  story: z.strictObject({ surah: surahNumber, title: text, image: imageKey }),
  /** One ayah shown word by word on the reader card, fetched from QF. */
  reader: z.strictObject({ verse: verseKey }),
  /** Feeling slugs, in chip order; each card shows the feeling's first ayah. */
  feelings: z.array(id).min(1).max(6),
  wrapped: z.array(z.strictObject({ value: text, line: copyKey, image: imageKey })).length(3),
  /** The film under "What's inside" (D-176). */
  film: z.strictObject({ youtubeId: z.string().regex(/^[\w-]{11}$/), poster: imageKey }),
  everyDay: z.strictObject({ surah: surahNumber, minutes: z.int().positive() }),
  ramadan: z.strictObject({ nights: z.int().positive(), tonight: z.int().positive() }),
  iphone: z.strictObject({ image: imageKey }),
  footer: z.strictObject({ painting: imageKey, word: imageKey }),
});

export type MediaEntry = z.infer<typeof mediaSchema>[string];
export type Landing = z.infer<typeof landingSchema>;

const searchCopyKey = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'a key under "search" in copy/en.json');

const searchDefaultEntrySchema = z
  .strictObject({
    id,
    badge: text,
    href: z.string().startsWith('/').optional(),
    storyPart: z.int().min(1).optional(),
    orders: z.literal(true).optional(),
    titleKey: searchCopyKey,
    subKey: searchCopyKey,
  })
  .refine(
    (entry) =>
      Number(entry.href !== undefined) +
        Number(entry.storyPart !== undefined) +
        Number(entry.orders === true) ===
      1,
    'set exactly one of href, storyPart or orders',
  );

/** content/search.json: badges, empty-query defaults, page jumps and shortcuts for the ⌘K palette and /search. */
export const searchContentSchema = z.strictObject({
  badges: z.strictObject({
    juzPrefix: text,
    story: text,
    page: text,
  }),
  defaults: z.array(searchDefaultEntrySchema).min(1),
  pages: z.array(z.strictObject({ id, href: z.string().startsWith('/'), subKey: searchCopyKey })).min(1),
  shortcuts: z.array(
    z.strictObject({
      id,
      badge: text,
      href: z.string().startsWith('/'),
      titleKey: searchCopyKey,
      subKey: searchCopyKey,
      keywords: z.array(text).min(1),
    }),
  ),
  aliases: z.record(z.string().regex(/^[a-z]+$/, 'use lowercase letters only'), surahNumber),
});

export type SearchContent = z.infer<typeof searchContentSchema>;

/** content/practise.json: the Practise page (/recite/practise). Passages are verse keys only. */
export const practiseContentSchema = z.strictObject({
  hero: imageKey,
  quickSets: z.array(z.strictObject({ id, title: text, from: verseKey, to: verseKey })).min(1),
  /** How many ayahs Test me asks for, and how many opening words it shows. */
  testAyahs: z.int().min(1).max(20),
  testWordsShown: z.int().min(1).max(10),
});

export type PractiseContent = z.infer<typeof practiseContentSchema>;

/** content/surah-lengths.json: seconds per surah for one reciter, written by scripts/surah-lengths.ts. A surah that couldn't be read is absent. */
export const surahLengthsSchema = z.strictObject({
  reciterId: z.int().positive(),
  measured: z.iso.date(),
  seconds: z.record(z.string().regex(/^\d{1,3}$/), z.int().positive()),
});

/** content/ambient.json: the /ambient page's hero, first suggestion and shelves. `status` marks wording still to be reviewed. */
export const ambientSchema = z.strictObject({
  status,
  hero: imageKey,
  /** The surah offered to someone who has not listened here yet. */
  suggested: surahNumber,
  shelves: z
    .array(z.strictObject({ id, title: text, image: imageKey, surahs: z.array(surahNumber).min(1).max(8) }))
    .min(1)
    .max(3),
});

export type AmbientContent = z.infer<typeof ambientSchema>;

/** content/explore.json: the Discover page (/explore): its hero, its cards, and the rows both the page and the nav menu show. */
const exploreCardSchema = z.strictObject({
  id,
  href: z.string().startsWith('/'),
  icon: id,
  image: imageKey,
  title: text,
  /** A short gold line at the card's foot, e.g. "16 questions". */
  meta: text,
  description: text,
  /** When true, kept off both the page and the nav menu, for a card whose page isn't ready. */
  hidden: z.boolean().optional(),
});

const exploreCategorySchema = z.strictObject({
  id,
  title: text,
  lead: text,
  items: z.array(id).min(1),
});

export const exploreSchema = z.strictObject({
  hero: imageKey,
  cards: z.array(exploreCardSchema).min(1),
  categories: z.array(exploreCategorySchema).min(1),
});

/** content/features.json: every feature by category, for /features. */
export const featuresSchema = z.strictObject({
  groups: z
    .array(
      z.strictObject({
        id,
        title: text,
        lead: text,
        items: z
          .array(z.strictObject({ title: text, href: z.string().startsWith('/'), description: text }))
          .min(1),
      }),
    )
    .min(1),
});

export type FeatureGroup = z.infer<typeof featuresSchema>['groups'][number];

export type ExploreCard = z.infer<typeof exploreCardSchema>;
export type ExploreContent = z.infer<typeof exploreSchema>;

/** content/they-ask.json: questions put to the Prophet ﷺ, answered by revelation (يسألونك). */
const theyAskQuestionSchema = z.strictObject({
  id,
  verses: z.array(verseKey).min(1),
  topic: text,
  question: text,
  asker: text,
  context: text,
  source: source,
  note: text.nullable(),
});

export const theyAskSchema = z.strictObject({
  questions: z
    .array(theyAskQuestionSchema)
    .min(1)
    .refine((list) => new Set(list.map((q) => q.id)).size === list.length, {
      message: 'question ids must be unique',
    }),
});

export type TheyAskQuestion = z.infer<typeof theyAskQuestionSchema>;
export type TheyAskFile = z.infer<typeof theyAskSchema>;

/** content/across.json: verse keys for Calls and Themes plus surah groupings for Openings (D-139). */
export const acrossSchema = z.strictObject({
  hero: imageKey,
  calls: z
    .array(
      z.strictObject({
        id,
        keys: z.array(verseKey).min(1),
      }),
    )
    .min(1),
  themes: z
    .array(
      z.strictObject({
        id,
        keys: z.array(verseKey).min(1),
        featured: z.array(verseKey).min(1),
      }),
    )
    .min(1),
  openings: z
    .array(
      z.strictObject({
        id,
        surahs: z.array(surahNumber).min(1),
      }),
    )
    .min(1),
});

export type AcrossContent = z.infer<typeof acrossSchema>;

/** content/questions.json: direct questions Allah asks in the Quran, stored as verse keys only (D-140). */
export const questionsSchema = z.strictObject({
  hero: imageKey,
  items: z
    .array(
      z.strictObject({
        key: verseKey,
        theme: id.optional(),
      }),
    )
    .min(1),
});

export type QuestionsContent = z.infer<typeof questionsSchema>;
const legalSectionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  heading: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).optional(),
  items: z.array(z.string().min(1)).optional(),
  after: z.array(z.string().min(1)).optional(),
});

/** content/legal.json: the Privacy Policy and Terms of Use, section by section. */
export const legalSchema = z.strictObject({
  updated: z.string().min(1),
  contactEmail: z.email(),
  privacy: z.array(legalSectionSchema).min(1),
  terms: z.array(legalSectionSchema).min(1),
});

export type LegalSection = z.infer<typeof legalSectionSchema>;
export type LegalContent = z.infer<typeof legalSchema>;
