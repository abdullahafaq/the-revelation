import type { Feeling } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import type { StoryAyah } from '../story/types.ts';
import type { FeelingCard, FeelingSummary, FeelingView } from './types.ts';

const EN_DASH = '–';

export interface FeelingInput {
  feeling: Feeling;
  /** QF's surah names. */
  qf: readonly Chapter[];
  /** Each verse key in the feeling → its ayahs from QF. */
  ayahs: ReadonlyMap<string, readonly Verse[]>;
}

/** Every verse key a feeling shows, each once (the dua often repeats the last step's). */
export function feelingVerseKeys(feeling: Feeling): string[] {
  return [...new Set([...feeling.steps.map((step) => step.verses), feeling.dua.verses])];
}

/** The grid's tiles, in the order given. */
export function buildFeelingSummaries(feelings: readonly Feeling[]): FeelingSummary[] {
  return feelings.map(({ slug, label, arabic, line }) => ({ slug, label, arabic, line }));
}

/** A feeling's four cards from our content and QF's names and ayahs (pure). */
export function buildFeeling({ feeling, qf, ayahs }: FeelingInput): FeelingView {
  const names = new Map(qf.map((c) => [c.number, c.nameSimple]));

  const card = (key: string, occasion: FeelingCard['occasion'], who: string | null): FeelingCard => {
    const range = parseVerseKey(key);
    const verses = ayahs.get(key);
    if (!range || !verses || verses.length === 0) throw new Error(`No ayahs loaded for feeling key "${key}"`);
    const surahName = names.get(range.surah) ?? String(range.surah);
    const ayah: StoryAyah = {
      key,
      ref: `${surahName} ${key.replace('-', EN_DASH)}`,
      verses: [...verses],
      translation: verses.map((v) => v.translation).join(' '),
      clause: null,
    };
    return {
      ayah,
      surah: range.surah,
      surahName,
      key: key.replace('-', EN_DASH),
      firstAyah: range.from,
      occasion,
      who,
    };
  };

  return {
    slug: feeling.slug,
    draft: feeling.status === 'draft',
    label: feeling.label,
    arabic: feeling.arabic,
    line: feeling.line,
    steps: feeling.steps.map((step) => card(step.verses, step.occasion, null)),
    dua: card(feeling.dua.verses, { kind: 'dua', text: feeling.dua.context, source: null }, feeling.dua.who),
    duaLink: feeling.dua.link ?? null,
  };
}
