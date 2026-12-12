import type { Verse } from '../qf/types.ts';

/**
 * The verse in the chosen translation. The footnote segments hold the default translation's words and
 * are drawn instead of the plain text, so they leave with it.
 */
export function withChosenText<V extends Pick<Verse, 'translation' | 'translationSegments'>>(
  verse: V,
  text: string | undefined,
): V {
  return text === undefined ? verse : { ...verse, translation: text, translationSegments: undefined };
}

/** The translation the reader saved while the site still offers it, else the site default (D-086). */
export function chosenTranslationId(
  offered: readonly { id: number }[],
  saved: number | null,
  defaultId: number,
): number {
  return saved !== null && offered.some((translation) => translation.id === saved) ? saved : defaultId;
}
