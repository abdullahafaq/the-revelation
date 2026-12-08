import { describe, expect, it } from 'vitest';
import { coveredRange, isReflectFeed, isTafsir, sheetUrl } from './sheet-data.ts';

describe('coveredRange', () => {
  it('is null for one ayah or none', () => {
    expect(coveredRange([])).toBeNull();
    expect(coveredRange(['68:4'])).toBeNull();
    expect(coveredRange(['68:4', '68:4'])).toBeNull();
  });

  it('spans the lowest to the highest ayah, in any order', () => {
    expect(coveredRange(['68:3', '68:1', '68:2'])).toBe('68:1–3');
  });

  it('ignores malformed keys and keys from another surah', () => {
    expect(coveredRange(['x', '68:0', '68:2', '69:9', '68:5'])).toBe('68:2–5');
  });
});

describe('shape guards', () => {
  it('accept the route shapes and reject anything else', () => {
    expect(isTafsir({ resourceName: '', verseKeys: [], paragraphs: [] })).toBe(true);
    expect(isTafsir({ error: 'upstream' })).toBe(false);
    expect(isTafsir(null)).toBe(false);
    expect(isReflectFeed({ posts: [], total: 0, moreUrl: 'https://quranreflect.com/1/1?feed=true' })).toBe(
      true,
    );
    expect(isReflectFeed({ posts: [] })).toBe(false);
    expect(isReflectFeed('posts')).toBe(false);
  });
});

describe('sheetUrl', () => {
  it('points each tab at its route', () => {
    expect(sheetUrl(68, 4, 'tafsir')).toBe('/api/tafsir/68/4');
    expect(sheetUrl(68, 4, 'lessons')).toBe('/api/reflect/68/4/lessons');
    expect(sheetUrl(68, 4, 'reflections')).toBe('/api/reflect/68/4/reflections');
  });
});
