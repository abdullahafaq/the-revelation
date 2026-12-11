import { describe, expect, it } from 'vitest';
import { parseReciteParams } from './range.ts';

const versesCount = (surah: number) => ({ 1: 7, 67: 30, 93: 11, 112: 4 })[surah];

describe('parseReciteParams', () => {
  it('defaults to find mode with no passage when params are empty', () => {
    expect(parseReciteParams({}, versesCount)).toEqual({ mode: 'find', passage: null });
  });

  it('parses practise mode with surah and from, defaulting to whole surah end', () => {
    expect(parseReciteParams({ mode: 'practise', surah: '67', from: '5' }, versesCount)).toEqual({
      mode: 'practise',
      passage: { surah: 67, fromAyah: 5, toAyah: 30 },
    });
  });

  it('clamps out-of-bounds verse numbers and swaps inverted ranges', () => {
    expect(parseReciteParams({ mode: 'practise', surah: '112', from: '3', to: '1' }, versesCount)).toEqual({
      mode: 'practise',
      passage: { surah: 112, fromAyah: 3, toAyah: 3 },
    });
    expect(parseReciteParams({ mode: 'practise', surah: '112', from: '99', to: '200' }, versesCount)).toEqual(
      {
        mode: 'practise',
        passage: { surah: 112, fromAyah: 4, toAyah: 4 },
      },
    );
  });

  it('rejects invalid surah numbers', () => {
    expect(parseReciteParams({ mode: 'practise', surah: '115' }, versesCount)).toEqual({
      mode: 'practise',
      passage: null,
    });
    expect(parseReciteParams({ mode: 'practise', surah: 'abc' }, versesCount)).toEqual({
      mode: 'practise',
      passage: null,
    });
  });
});
