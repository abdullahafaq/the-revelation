import { describe, expect, it } from 'vitest';
import { readingMinutes } from './reading-time.ts';

describe('readingMinutes', () => {
  it('is a quarter minute an ayah, at least one minute', () => {
    expect(readingMinutes(3)).toBe(1);
    expect(readingMinutes(286)).toBe(72);
  });
});
