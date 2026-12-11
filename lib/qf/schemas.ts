import 'server-only';
import { z } from 'zod';

// Raw Quran Foundation response shapes, checked against the live API on 8 Dec 2026. Only the
// fields we use are listed; z.object drops the rest. These never leave lib/qf: content.ts maps
// them into the types in types.ts.

const chapter = z.object({
  id: z.int().min(1).max(114),
  revelation_place: z.enum(['makkah', 'madinah']),
  revelation_order: z.int().min(1).max(114),
  bismillah_pre: z.boolean(),
  name_simple: z.string(),
  name_arabic: z.string(),
  verses_count: z.int().positive(),
  pages: z.tuple([z.int(), z.int()]),
  translated_name: z.object({ name: z.string() }),
});

export const chaptersResponse = z.object({ chapters: z.array(chapter).length(114) });
export const chapterResponse = z.object({ chapter });

export const chapterInfoResponse = z.object({
  chapter_info: z
    .object({
      chapter_id: z.int(),
      short_text: z.string().nullish(),
      source: z.string().nullish(),
      text: z.string(),
    })
    .nullable(),
});

const word = z.object({
  position: z.int().positive(),
  char_type_name: z.string(),
  text_qpc_hafs: z.string(),
  line_number: z.int().nullish(),
  page_number: z.int().nullish(),
  audio_url: z.string().nullish(),
  translation: z.object({ text: z.string().nullish() }).nullish(),
  transliteration: z.object({ text: z.string().nullish() }).nullish(),
});

const verse = z.object({
  verse_number: z.int().positive(),
  verse_key: z.string(),
  page_number: z.int(),
  juz_number: z.int(),
  hizb_number: z.int(),
  sajdah_number: z.int().nullish(),
  words: z.array(word).default([]),
  translations: z.array(z.object({ resource_id: z.int(), text: z.string() })).default([]),
});

export const verseResponse = z.object({ verse });

export const versesResponse = z.object({
  verses: z.array(verse),
  pagination: z.object({
    current_page: z.int(),
    next_page: z.int().nullable(),
    total_pages: z.int(),
    total_records: z.int(),
  }),
});

export const tafsirResponse = z.object({
  tafsir: z.object({
    resource_id: z.int(),
    resource_name: z.string(),
    text: z.string(),
    verses: z.record(z.string(), z.unknown()),
  }),
});

export const footnoteResponse = z.object({
  foot_note: z.object({
    id: z.int(),
    text: z.string(),
  }),
});

export const translationsResponse = z.object({
  translations: z.array(
    z.object({ id: z.int(), name: z.string(), author_name: z.string().nullish(), language_name: z.string() }),
  ),
});

export const chapterRecitersResponse = z.object({
  reciters: z.array(
    z.object({
      id: z.int(),
      name: z.string(),
      style: z.object({ name: z.string() }).nullish(),
      translated_name: z.object({ name: z.string() }).nullish(),
    }),
  ),
});

export const chapterAudioResponse = z.object({
  audio_file: z.object({
    audio_url: z.url({ protocol: /^https$/ }),
    duration: z.number().nullish(),
    timestamps: z
      .array(
        z.object({
          verse_key: z.string(),
          timestamp_from: z.number(),
          timestamp_to: z.number(),
          // [word position, start ms, end ms]; some older recitations send shorter entries.
          segments: z.array(z.array(z.number())).nullish(),
        }),
      )
      .default([]),
  }),
});

const searchItem = z.object({
  key: z.string(),
  result_type: z.string(),
  // The matched text with <em> highlights (with get_text=1).
  name: z.string().nullish(),
  arabic: z.string().nullish(),
  isTransliteration: z.boolean().optional(),
});

export const searchResponse = z.object({
  result: z.object({ navigation: z.array(searchItem).default([]), verses: z.array(searchItem).default([]) }),
});

export const juzsResponse = z.object({
  juzs: z.array(
    z.object({
      juz_number: z.int().min(1).max(30),
      // surah number → "from-to" ayahs, e.g. { "1": "1-7", "2": "1-141" }
      verse_mapping: z.record(z.string(), z.string().regex(/^\d+-\d+$/)),
    }),
  ),
});

const reflectAuthor = z.object({
  fullName: z.string().nullish(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  username: z.string().nullish(),
});

// Ids are kept as number | string and checked in reflect.ts; QF ids stay below 2^53 today.
const reflectPost = z.object({
  id: z.union([z.number(), z.string()]),
  body: z.string().nullish(),
  postTypeId: z.number().nullish(),
  reviewStatus: z.number().nullish(),
  verified: z.boolean().nullish(),
  draft: z.boolean().nullish(),
  reported: z.boolean().nullish(),
  author: reflectAuthor.nullish(),
});

export const reflectFeedResponse = z.object({
  data: z.array(reflectPost).default([]),
});
