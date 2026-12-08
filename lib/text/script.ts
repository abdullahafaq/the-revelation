const ARABIC_LETTER = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/u;
const LETTER = /\p{L}/u;

/**
 * True when most letters in `text` are Arabic script, so the paragraph is set right to left with
 * `lang="ar"`. Tafsir mixes English commentary with quoted ayahs on their own lines.
 */
export function isMostlyArabic(text: string): boolean {
  let arabic = 0;
  let letters = 0;
  for (const char of text) {
    if (!LETTER.test(char)) continue;
    letters += 1;
    if (ARABIC_LETTER.test(char)) arabic += 1;
  }
  return letters > 0 && arabic / letters > 0.5;
}
