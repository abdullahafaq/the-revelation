import { describe, expect, it } from 'vitest';
import { activeNeed } from './need-spy.ts';

describe('activeNeed', () => {
  it('is the first need before any has reached the line', () => {
    expect(activeNeed([300, 900, 1500], 100)).toBe(0);
  });

  it('is the last need whose top is at or above the line', () => {
    expect(activeNeed([-800, 40, 700], 100)).toBe(1);
    expect(activeNeed([-1500, -700, 100], 100)).toBe(2);
  });

  it('is the first need for no sections at all', () => {
    expect(activeNeed([], 100)).toBe(0);
  });
});
