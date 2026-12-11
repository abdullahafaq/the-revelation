import { decodeEntities } from './entities.ts';

/**
 * Turns QF HTML (tafsir, chapter info, translations) into plain paragraphs. Tags, comments and
 * footnote markers (`<sup>` with its number) are dropped; a lone `<` in the text is kept, because
 * the result is always rendered as text (D-013: no dangerouslySetInnerHTML anywhere).
 */
export function htmlToParagraphs(html: string): string[] {
  const text = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|sup)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|blockquote|tr)\s*>/gi, '\n\n')
    // Only things shaped like tags; attribute values may contain ">" when quoted.
    .replace(
      /<\/?[a-z][a-z0-9-]*(?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*\s*\/?>/gi,
      '',
    );
  return decodeEntities(text)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 0);
}

/** One line of plain text, for short fields like a verse's translation. */
export function htmlToText(html: string): string {
  return htmlToParagraphs(html).join(' ');
}

export type TranslationSegment =
  | { kind: 'text'; text: string }
  | { kind: 'footnote'; id: number; label: string };

const FOOTNOTE_SUP_RE =
  /<sup\b[^>]*\bfoot_note\s*=\s*(?:"(\d+)"|'([^']+)'|(\d+))[^>]*>([\s\S]*?)<\/sup\s*>/gi;

/**
 * Splits QF translation HTML into plain text and inline footnote markers (`<sup foot_note=ID>n</sup>`),
 * keeping all text sanitised (D-013, D-140).
 */
export function htmlToTranslationSegments(html: string): TranslationSegment[] {
  const segments: TranslationSegment[] = [];
  let cursor = 0;
  FOOTNOTE_SUP_RE.lastIndex = 0;
  for (const match of html.matchAll(FOOTNOTE_SUP_RE)) {
    const start = match.index ?? 0;
    const rawBefore = html.slice(cursor, start);
    if (rawBefore.length > 0) {
      const cleaned = htmlToText(rawBefore);
      if (cleaned.length > 0) {
        const leadingSpace = /^\s/.test(rawBefore) && segments.length > 0 ? ' ' : '';
        segments.push({ kind: 'text', text: `${leadingSpace}${cleaned}` });
      }
    }
    const id = Number(match[1] ?? match[2] ?? match[3]);
    const label = htmlToText(match[4] ?? '') || '*';
    if (Number.isInteger(id) && id > 0) {
      segments.push({ kind: 'footnote', id, label });
    }
    cursor = start + match[0].length;
  }
  const rawAfter = html.slice(cursor);
  if (rawAfter.length > 0) {
    const cleaned = htmlToText(rawAfter);
    if (cleaned.length > 0) {
      const leadingSpace = /^\s/.test(rawAfter) && segments.length > 0 ? ' ' : '';
      segments.push({ kind: 'text', text: `${leadingSpace}${cleaned}` });
    }
  }
  return segments;
}
