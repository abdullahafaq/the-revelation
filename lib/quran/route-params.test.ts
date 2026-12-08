import { describe, expect, it } from 'vitest';
import { ayahFromHash, ayahHash, parseRouteInt } from './route-params.ts';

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
