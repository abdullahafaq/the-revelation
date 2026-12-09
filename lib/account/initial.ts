const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * The first character a reader would see of the name: a whole grapheme, so an accent, a joined
 * emoji or a non-Latin letter stays intact. Uppercased only when that keeps it one character
 * (`ß` would become `SS`). No name has no initial, so the caller keeps the plain icon.
 */
export function initialOf(name: string | null): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  const first = graphemes.segment(trimmed)[Symbol.iterator]().next().value?.segment;
  if (!first) return null;
  const upper = first.toLocaleUpperCase();
  return [...graphemes.segment(upper)].length === 1 ? upper : first;
}
