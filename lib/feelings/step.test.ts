import { describe, expect, it } from 'vitest';
import { stepTo, swipeDelta } from './step.ts';

describe('stepTo', () => {
  it('moves by one inside the range', () => {
    expect(stepTo(0, 1, 4)).toBe(1);
    expect(stepTo(3, -1, 4)).toBe(2);
  });

  it('stops at either end', () => {
    expect(stepTo(0, -1, 4)).toBeNull();
    expect(stepTo(3, 1, 4)).toBeNull();
  });
});

describe('swipeDelta', () => {
  it('goes on for a swipe left and back for a swipe right', () => {
    expect(swipeDelta(-120, 10)).toBe(1);
    expect(swipeDelta(120, -10)).toBe(-1);
  });

  it('ignores a short swipe', () => {
    expect(swipeDelta(-60, 0)).toBeNull();
    expect(swipeDelta(30, 0)).toBeNull();
  });

  it('ignores a swipe that is mostly downward, which is a scroll', () => {
    expect(swipeDelta(-100, 80)).toBeNull();
    expect(swipeDelta(100, -70)).toBeNull();
  });
});
