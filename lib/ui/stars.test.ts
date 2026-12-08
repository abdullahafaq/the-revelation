import { describe, expect, it } from 'vitest';
import { makeStars, seeded } from './stars.ts';

describe('makeStars', () => {
  it('is the same on every call, so server and client agree', () => {
    expect(makeStars(20, 11)).toEqual(makeStars(20, 11));
    expect(makeStars(20, 11)).not.toEqual(makeStars(20, 23));
  });

  it('keeps stars inside the sky with a negative delay', () => {
    for (const star of makeStars(80, 11)) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThanOrEqual(100);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThanOrEqual(92);
      expect(star.delay).toBeLessThanOrEqual(0);
      expect(star.duration).toBeGreaterThanOrEqual(3);
      expect(star.duration).toBeLessThanOrEqual(7);
    }
  });

  it('draws noise between 0 and 1', () => {
    for (let i = 0; i < 50; i++) {
      const value = seeded(i, 7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
