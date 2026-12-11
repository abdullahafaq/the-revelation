import { describe, expect, it } from 'vitest';
import { nextCardIndex, prevCardIndex, swipeDirection } from './deck.ts';

describe('questions deck navigation', () => {
  it('wraps next and previous indices around total length', () => {
    expect(nextCardIndex(0, 5)).toBe(1);
    expect(nextCardIndex(4, 5)).toBe(0);
    expect(prevCardIndex(0, 5)).toBe(4);
    expect(prevCardIndex(2, 5)).toBe(1);
    expect(nextCardIndex(0, 0)).toBe(0);
    expect(prevCardIndex(0, 0)).toBe(0);
  });

  it('detects horizontal swipes and ignores vertical or tiny gestures', () => {
    expect(swipeDirection(-60, 10)).toBe('next');
    expect(swipeDirection(60, -10)).toBe('prev');
    expect(swipeDirection(20, 5)).toBeNull();
    expect(swipeDirection(-50, 80)).toBeNull();
  });
});
