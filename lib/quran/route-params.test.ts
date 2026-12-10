import { describe, expect, it } from 'vitest';
import {
  ayahFromHash,
  ayahHash,
  duaHref,
  feelingHref,
  isStoryHash,
  noteFromHash,
  noteHref,
  parseRouteInt,
  readerHref,
  storyHref,
  tafsirFromHash,
  tafsirHref,
} from './route-params.ts';

describe('parseRouteInt', () => {
  it('accepts a canonical integer inside the bounds', () => {
    expect(parseRouteInt('2', 1, 114)).toBe(2);
    expect(parseRouteInt('1', 1, 114)).toBe(1);
    expect(parseRouteInt('114', 1, 114)).toBe(114);
  });

  it('rejects numbers outside the bounds', () => {
    expect(parseRouteInt('0', 1, 114)).toBeNull();
    expect(parseRouteInt('115', 1, 114)).toBeNull();
  });

  it('rejects anything that is not a plain decimal integer', () => {
    for (const raw of ['2.5', '02x', '02', '', ' 2', '2 ', '+2', '-1', '1e2', '0x10', 'abc', '٢']) {
      expect(parseRouteInt(raw, 1, 114)).toBeNull();
    }
  });

  it('rejects integers too large to be exact', () => {
    expect(parseRouteInt('99999999999999999999', 1, Number.MAX_SAFE_INTEGER)).toBeNull();
  });
});

describe('ayahHash / ayahFromHash', () => {
  it('round-trips an ayah within the surah', () => {
    expect(ayahFromHash(ayahHash(142), 286)).toBe(142);
    expect(ayahFromHash(ayahHash(1), 7)).toBe(1);
  });

  it('rejects other fragments and ayahs past the end', () => {
    for (const hash of ['', '#', '#ayah-', '#ayah-0', '#ayah-8', '#ayah-02', '#verse-3', 'ayah-3']) {
      expect(ayahFromHash(hash, 7)).toBeNull();
    }
  });
});

describe('reader links', () => {
  it('opens a surah, at an ayah past the first, or with its story', () => {
    expect(readerHref(18)).toBe('/quran/18');
    expect(readerHref(2, 1)).toBe('/quran/2');
    expect(readerHref(2, 142)).toBe('/quran/2#ayah-142');
    expect(storyHref(96)).toBe('/quran/96#story');
    expect(isStoryHash('#story')).toBe(true);
    expect(isStoryHash('#ayah-1')).toBe(false);
  });
});

describe('noteHref / noteFromHash', () => {
  it('round-trips an ayah within the surah', () => {
    const hash = noteHref(9, 40).replace('/quran/9', '');
    expect(noteHref(9, 40)).toBe('/quran/9#note-40');
    expect(noteFromHash(hash, 129)).toBe(40);
    expect(noteFromHash('#note-1', 7)).toBe(1);
  });

  it('rejects other fragments and ayahs past the end', () => {
    for (const hash of ['', '#note-', '#note-0', '#note-8', '#note-02', '#story', '#ayah-3', 'note-3']) {
      expect(noteFromHash(hash, 7)).toBeNull();
    }
  });
});

describe('tafsirHref / tafsirFromHash', () => {
  it('round-trips an ayah within the surah', () => {
    const hash = tafsirHref(2, 189).replace('/quran/2', '');
    expect(tafsirHref(2, 189)).toBe('/quran/2#tafsir-189');
    expect(tafsirFromHash(hash, 286)).toBe(189);
    expect(tafsirFromHash('#tafsir-1', 7)).toBe(1);
  });

  it('rejects other fragments and ayahs past the end', () => {
    for (const hash of [
      '',
      '#tafsir-',
      '#tafsir-0',
      '#tafsir-8',
      '#tafsir-02',
      '#story',
      '#note-3',
      '#ayah-3',
      'tafsir-3',
    ]) {
      expect(tafsirFromHash(hash, 7)).toBeNull();
    }
  });
});

describe('feelingHref', () => {
  it('is the feeling under /feelings', () => {
    expect(feelingHref('sad')).toBe('/feelings/sad');
  });
});

describe('duaHref', () => {
  it('is the dua page with the id as the fragment', () => {
    expect(duaHref('adam')).toBe('/duas#adam');
  });
});
