const LATIN_NOISE = /[\s\-'’‘`ʿʾ]/gu;
// Tashkeel, tatweel and Quranic marks; the range stops short of the Arabic-Indic digits (U+0660–0669).
const ARABIC_MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/gu;
const ARABIC_ARTICLE = /^(?:al|an|ar|as|ash|at|ad|az|adh)-/i;

/** "١٨" and "۱۸" (Arabic-Indic and Persian digits) read as 18. */
export function latinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (d) => String((d.codePointAt(0) ?? 0) & 0xf));
}

export function normaliseLatin(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(LATIN_NOISE, '');
}

/** Strips a leading transliterated Arabic definite article ("Al-Baqarah" → "Baqarah"). */
export function stripArabicArticle(name: string): string {
  return name.replace(ARABIC_ARTICLE, '');
}

export function stripArabicMarks(text: string): string {
  // Alef wasla and the hamzated alefs are typed as a plain alef.
  return text
    .normalize('NFC')
    .replace(ARABIC_MARKS, '')
    .replace(/[\u0671\u0622\u0623\u0625]/gu, '\u0627')
    .trim();
}
