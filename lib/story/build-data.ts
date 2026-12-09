import type {
  ImageEntry,
  Chapter as JourneyChapterContent,
  StageEntry,
  StoryPart,
  SurahStory,
} from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import type { StoryAyah, StoryChip, StoryData, StoryPartView, StoryScreen } from './types.ts';

export interface StoryInput {
  parts: readonly StoryPart[];
  stage: readonly StageEntry[];
  /** Journey chapters, whose `storyPart` ties each surah to a part. */
  chapters: readonly JourneyChapterContent[];
  stories: readonly Pick<SurahStory, 'number' | 'chapter'>[];
  /** QF's names. */
  qf: readonly Chapter[];
  /** Each verse key in the content → its ayahs from QF. */
  ayahs: ReadonlyMap<string, readonly Verse[]>;
  /** Surah numbers in revelation order. */
  order: readonly number[];
  images: (key: string) => ImageEntry;
  reciters: StoryData['reciters'];
}

const EN_DASH = '–';

/** Footnote markup that QF's text should not carry (lib/qf strips it); dropped before splitting. */
function plainSentences(translation: string): string[] {
  return translation
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup\s*>/gi, '')
    .replace(/<[^>]*>/g, '')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * The ending's passage cut to its clause: the verse's words `from..to` and the one translation
 * sentence that matches, with its closing full stop dropped. When the range or the sentence can't
 * be matched the page still shows the verse, whole, with the clause only marked (never an error:
 * a recorded QF fixture test is what guards the match).
 */
function clauseOf(ayah: StoryAyah, part: StoryPart): StoryAyah {
  const range = part.keyAyahWords;
  const verse = ayah.verses.length === 1 ? ayah.verses[0] : undefined;
  if (!range || !verse) return ayah;
  const words = verse.words.filter((w) => w.position >= range.from && w.position <= range.to);
  if (words.length !== range.to - range.from + 1) return ayah;
  const sentences = plainSentences(verse.translation);
  const sentence = part.keyAyahSentence;
  const picked = sentence && sentences.length === sentence.of ? sentences[sentence.index] : undefined;
  const clause = { fromWord: range.from, toWord: range.to };
  if (picked === undefined) return { ...ayah, clause: { ...clause, cut: false } };
  return {
    ...ayah,
    verses: [{ ...verse, words, text: words.map((w) => w.text).join(' ') }],
    translation: picked.replace(/[.!?]$/, ''),
    clause: { ...clause, cut: true },
  };
}

/** Every verse key the parts show, each once. */
export function storyVerseKeys(parts: readonly StoryPart[]): string[] {
  const keys = new Set<string>();
  for (const part of parts) {
    keys.add(part.keyAyah);
    for (const step of part.steps) if (step.verses) keys.add(step.verses);
  }
  return [...keys];
}

/** The story's screens and framing from QF names and ayahs, our parts and their staging (pure). */
export function buildStoryData(input: StoryInput): StoryData {
  const names = new Map(input.qf.map((c) => [c.number, c.nameSimple]));
  const nameOf = (n: number) => names.get(n) ?? String(n);
  const chip = (number: number): StoryChip => ({ number, name: nameOf(number) });

  const ayahOf = (key: string): StoryAyah => {
    const verses = input.ayahs.get(key);
    if (!verses || verses.length === 0) throw new Error(`No ayahs loaded for story key "${key}"`);
    const [surah = ''] = key.split(':');
    return {
      key,
      ref: `${nameOf(Number(surah))} ${key.replace('-', EN_DASH)}`,
      verses: [...verses],
      translation: verses.map((v) => v.translation).join(' '),
      clause: null,
    };
  };

  const finalAyahOf = (part: StoryPart): StoryAyah => clauseOf(ayahOf(part.keyAyah), part);

  const surahsOfPart = (part: number): Set<number> => {
    const chapterIds = new Set(input.chapters.filter((c) => c.storyPart === part).map((c) => c.id));
    return new Set(input.stories.filter((s) => chapterIds.has(s.chapter)).map((s) => s.number));
  };

  const lastIndex = input.parts.length - 1;
  const parts: StoryPartView[] = input.parts.map((part, index) => {
    const stage = input.stage.find((s) => s.part === part.part);
    if (!stage) throw new Error(`Story part ${part.part} has no entry in content/story/stage.json`);
    const calligraphy = input.images(part.calligraphy);
    const scene = input.images(part.scene);

    const steps: StoryScreen[] = part.steps.map((step) => {
      if (step.kind === 'ayah') {
        return {
          kind: 'ayah',
          ayah: ayahOf(step.verses),
          context: step.context ?? null,
          source: step.source ?? null,
        };
      }
      const ayah = step.verses ? ayahOf(step.verses) : null;
      if (step.kind === 'map') {
        return {
          kind: 'map',
          stop: step.stop,
          heading: step.heading,
          text: step.text,
          source: step.source,
          ayah,
        };
      }
      return { kind: 'step', heading: step.heading, text: step.text, source: step.source, ayah };
    });

    const next = input.parts[index + 1];
    const listed = new Set(part.surahs);
    const ending: StoryScreen =
      next === undefined || index === lastIndex
        ? {
            kind: 'final',
            ayah: finalAyahOf(part),
            context: part.keyAyahContext ?? null,
            source: part.keyAyahSource ?? null,
          }
        : {
            kind: 'end',
            chips: part.surahs.map(chip),
            more: [...surahsOfPart(part.part)].filter((n) => !listed.has(n)).length,
            next: { part: next.part, title: next.title },
          };

    return {
      part: part.part,
      draft: part.status === 'draft',
      title: part.title,
      years: part.years,
      place: part.place,
      stop: part.stop,
      intro: part.intro,
      link: part.link ?? null,
      calligraphy: {
        src: calligraphy.src,
        alt: calligraphy.alt,
        width: calligraphy.width,
        height: calligraphy.height,
      },
      scene: {
        src: scene.src,
        portrait: scene.portrait ?? null,
        base: scene.base ?? null,
        alt: scene.alt,
      },
      stage,
      screens: [{ kind: 'open' }, ...steps, ending],
    };
  });

  return {
    parts,
    firstSurah: chip(input.order[0] ?? 1),
    reciters: input.reciters,
  };
}
