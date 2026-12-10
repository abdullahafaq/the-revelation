import { describe, expect, it } from 'vitest';
import { snippetFrom, snippetUrl, verseTextsFrom } from './snippet.ts';

const page = {
  verses: [
    { number: 51, translation: '  a line  ', words: [] },
    { number: 52, translation: '' },
  ],
};

describe('snippetUrl', () => {
  it('asks for the 50-ayah page that holds the ayah', () => {
    expect(snippetUrl(2, 1)).toBe('/api/verses/2/1');
    expect(snippetUrl(2, 50)).toBe('/api/verses/2/1');
    expect(snippetUrl(2, 51)).toBe('/api/verses/2/2');
  });
});

describe('snippetFrom', () => {
  it("finds the ayah's translation", () => {
    expect(snippetFrom(page, 51)).toBe('a line');
  });

  it('is null for a missing ayah, an empty translation or a malformed body', () => {
    expect(snippetFrom(page, 99)).toBeNull();
    expect(snippetFrom(page, 52)).toBeNull();
    expect(snippetFrom({ verses: 'nope' }, 51)).toBeNull();
    expect(snippetFrom(null, 51)).toBeNull();
  });
});

describe('verseTextsFrom', () => {
  it('maps each ayah on the page to its Arabic and translation', () => {
    const texts = verseTextsFrom({
      verses: [
        { number: 1, text: ' ar 1 ', translation: ' tr 1 ', words: [] },
        { number: 2, text: 'ar 2', translation: 'tr 2' },
      ],
    });
    expect(texts?.get(1)).toEqual({ arabic: 'ar 1', translation: 'tr 1' });
    expect(texts?.get(2)).toEqual({ arabic: 'ar 2', translation: 'tr 2' });
  });

  it('leaves out an ayah with no Arabic or no translation', () => {
    const texts = verseTextsFrom({
      verses: [
        { number: 1, text: '', translation: 'tr' },
        { number: 2, text: 'ar', translation: '  ' },
      ],
    });
    expect(texts?.size).toBe(0);
  });

  it('is null for a malformed body', () => {
    expect(verseTextsFrom({ verses: [{ number: 1, translation: 'tr' }] })).toBeNull();
    expect(verseTextsFrom(null)).toBeNull();
  });
});
