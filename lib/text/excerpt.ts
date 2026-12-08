const ELLIPSIS = '…';

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

/** Cuts at the last word boundary within `limit` characters; never splits a surrogate pair. */
function cutAtWord(text: string, limit: number): string {
  let end = limit;
  if (end > 0 && end < text.length && isHighSurrogate(text.charCodeAt(end - 1))) end -= 1;
  const head = text.slice(0, end);
  // A boundary exactly at the cut also counts, so the next char being a space keeps the last word.
  const boundary = text.charAt(end) === ' ' ? end : head.lastIndexOf(' ');
  return (boundary > 0 ? text.slice(0, boundary) : head).trimEnd();
}

/**
 * Keeps whole paragraphs until the character budget runs out, then cuts the paragraph that
 * crosses it at a word boundary and adds an ellipsis. A single word longer than the budget is
 * cut mid-word, because there is no better place. `maxParagraphs` also stops a post written as
 * dozens of one-word lines from becoming a card taller than the screen.
 */
export function excerpt(
  paragraphs: string[],
  maxChars: number,
  maxParagraphs = Number.POSITIVE_INFINITY,
): { paragraphs: string[]; truncated: boolean } {
  const kept: string[] = [];
  let used = 0;
  for (const paragraph of paragraphs) {
    if (kept.length >= maxParagraphs) {
      kept[kept.length - 1] += ELLIPSIS;
      return { paragraphs: kept, truncated: true };
    }
    const room = maxChars - used;
    if (paragraph.length <= room) {
      kept.push(paragraph);
      used += paragraph.length;
      continue;
    }
    // Reserve one character for the ellipsis so the total stays within the budget.
    const cut = room > 1 ? cutAtWord(paragraph, room - 1) : '';
    if (cut) kept.push(cut + ELLIPSIS);
    else if (kept.length > 0) kept[kept.length - 1] += ELLIPSIS;
    return { paragraphs: kept, truncated: true };
  }
  return { paragraphs: kept, truncated: false };
}
