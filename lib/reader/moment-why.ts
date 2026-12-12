import type { MomentData } from './types.ts';

type Paragraph = MomentData['story']['behind'][number];

export interface WhyParagraph extends Omit<Paragraph, 'source'> {
  /** Null when the next paragraph carries the same source, so the slide names it once. */
  source: string | null;
}

interface WhyOptions {
  known: boolean;
  /** The sentence that says no occasion is recorded: the slide's heading already says it. */
  opener: string;
}

/**
 * The Moment's "why" slide: the surah-wide paragraph first, then one about particular ayahs. Two at
 * most, so the step stays one idea.
 */
export function whyParagraphs(behind: readonly Paragraph[], { known, opener }: WhyOptions): WhyParagraph[] {
  const picked = [...behind]
    .sort((a, b) => Number(a.verses !== null) - Number(b.verses !== null))
    .slice(0, 2);
  return picked.map((p, i) => ({
    ...p,
    text: !known && p.text.startsWith(`${opener} `) ? p.text.slice(opener.length + 1) : p.text,
    source: picked[i + 1]?.source === p.source ? null : p.source,
  }));
}

/** The hizb (U+06DE) and sajdah (U+06E9) signs guide a reader through a mushaf page; they aren't part of the ayah. */
const PAGE_SIGNS = /[۞۩]/g;

/** An ayah quoted on its own, without the signs that belong to the page it came from. */
export function quotedAyah(text: string): string {
  return text.replace(PAGE_SIGNS, '').trim();
}
