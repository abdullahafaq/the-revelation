import { describe, expect, it } from 'vitest';
import { isMostlyArabic } from './script.ts';

describe('isMostlyArabic', () => {
  it('is false for empty text, digits and punctuation', () => {
    expect(isMostlyArabic('')).toBe(false);
    expect(isMostlyArabic('68:4 — (1)')).toBe(false);
  });

  it('is true for an Arabic line, even with digits and brackets', () => {
    expect(isMostlyArabic('﴿كتاب التفسير﴾ (1)')).toBe(true);
  });

  it('is false for English with a short Arabic word inside', () => {
    expect(isMostlyArabic('The word كتاب (kitab) means a book, as the commentary explains.')).toBe(false);
  });
});
