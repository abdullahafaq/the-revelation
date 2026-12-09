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
