/** The board's nav avatar shows at most two initials (Main board, `initials`). */
const MAX_INITIALS = 2;

// Made per call, never at module load: an engine without Intl.Segmenter falls back to code points.
function graphemes(): Intl.Segmenter | null {
  return typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
}

function split(text: string, segmenter: Intl.Segmenter | null): string[] {
  return segmenter ? [...segmenter.segment(text)].map((part) => part.segment) : [...text];
}

/**
 * The first character of each word of the name, at most two: whole graphemes, so an accent, a
 * joined emoji or a non-Latin letter stays intact. Each is uppercased only when that keeps it one
 * character (`ß` would become `SS`). No name has no initials, so the caller keeps the plain icon.
 */
export function initialsOf(name: string | null): string | null {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0) return null;
  const segmenter = graphemes();
  return words
    .slice(0, MAX_INITIALS)
    .map((word) => {
      const first = split(word, segmenter)[0] ?? '';
      const upper = first.toLocaleUpperCase();
      return split(upper, segmenter).length === 1 ? upper : first;
    })
    .join('');
}
