import { describe, expect, it } from 'vitest';
import { MAX_SEARCH_QUERY, parseQuery, shouldSearchWords } from './query';

describe('parseQuery', () => {
  it('treats blank input as empty', () => {
    expect(parseQuery('')).toEqual({ kind: 'empty' });
    expect(parseQuery('   \t ')).toEqual({ kind: 'empty' });
  });

  it('parses juz queries in common forms and Arabic digits', () => {
    expect(parseQuery('juz 12')).toEqual({ kind: 'juz', juz: 12 });
    expect(parseQuery('J1')).toEqual({ kind: 'juz', juz: 1 });
    expect(parseQuery('para 30')).toEqual({ kind: 'juz', juz: 30 });
    expect(parseQuery('juz ١٢')).toEqual({ kind: 'juz', juz: 12 });
    expect(parseQuery('juz 31')).toEqual({ kind: 'text', raw: 'juz 31' });
    expect(parseQuery('juz 0')).toEqual({ kind: 'text', raw: 'juz 0' });
  });

  it('parses numeric verse keys with colon or space', () => {
    expect(parseQuery('2:255')).toEqual({ kind: 'verse', surah: 2, ayah: 255 });
    expect(parseQuery('2 255')).toEqual({ kind: 'verse', surah: 2, ayah: 255 });
    expect(parseQuery('٢:٢٥٥')).toEqual({ kind: 'verse', surah: 2, ayah: 255 });
    expect(parseQuery('115:1')).toEqual({ kind: 'text', raw: '115:1' });
    expect(parseQuery('2:0')).toEqual({ kind: 'text', raw: '2:0' });
  });

  it('parses surah numbers within 1–114', () => {
    expect(parseQuery('18')).toEqual({ kind: 'surah_number', surah: 18 });
    expect(parseQuery('١١٤')).toEqual({ kind: 'surah_number', surah: 114 });
    expect(parseQuery('0')).toEqual({ kind: 'text', raw: '0' });
    expect(parseQuery('115')).toEqual({ kind: 'text', raw: '115' });
  });

  it('parses named verse keys in Latin and Arabic', () => {
    expect(parseQuery('Al-Baqarah 255')).toEqual({
      kind: 'named_verse',
      nameQuery: 'Al-Baqarah',
      ayah: 255,
      raw: 'Al-Baqarah 255',
    });
    expect(parseQuery('baqarah:255')).toEqual({
      kind: 'named_verse',
      nameQuery: 'baqarah',
      ayah: 255,
      raw: 'baqarah:255',
    });
    expect(parseQuery('البقرة ٢٥٥')).toEqual({
      kind: 'named_verse',
      nameQuery: 'البقرة',
      ayah: 255,
      raw: 'البقرة ٢٥٥',
    });
  });

  it('falls back to text for words and short names', () => {
    expect(parseQuery('mercy')).toEqual({ kind: 'text', raw: 'mercy' });
    expect(parseQuery('ya')).toEqual({ kind: 'text', raw: 'ya' });
  });
});

describe('shouldSearchWords', () => {
  it('only searches words for text queries of 3 to MAX_SEARCH_QUERY characters', () => {
    expect(shouldSearchWords(parseQuery(''))).toBe(false);
    expect(shouldSearchWords(parseQuery('ya'))).toBe(false);
    expect(shouldSearchWords(parseQuery('18'))).toBe(false);
    expect(shouldSearchWords(parseQuery('2:255'))).toBe(false);
    expect(shouldSearchWords(parseQuery('juz 12'))).toBe(false);
    expect(shouldSearchWords(parseQuery('baqarah 255'))).toBe(false);
    expect(shouldSearchWords(parseQuery('mercy'))).toBe(true);
    expect(shouldSearchWords(parseQuery('a'.repeat(MAX_SEARCH_QUERY)))).toBe(true);
    expect(shouldSearchWords(parseQuery('a'.repeat(MAX_SEARCH_QUERY + 1)))).toBe(false);
  });
});
