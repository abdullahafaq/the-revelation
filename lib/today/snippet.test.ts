import { describe, expect, it } from 'vitest';
import { snippetFrom, snippetUrl } from './snippet.ts';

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
