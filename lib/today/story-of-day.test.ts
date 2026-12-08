import { describe, expect, it } from 'vitest';
import { storyOfDay } from './story-of-day.ts';

const list = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 112];

describe('storyOfDay', () => {
  it('starts the list on 1 January and steps one a day', () => {
    expect(storyOfDay(new Date(2026, 0, 1, 0, 0), list)).toBe(10);
    expect(storyOfDay(new Date(2026, 0, 2, 23, 59), list)).toBe(20);
    expect(storyOfDay(new Date(2026, 0, 13, 12), list)).toBe(10);
  });

  it('wraps by day of year at the end of the year', () => {
    // 31 Dec 2026 is day 364 (0-based): 364 % 12 = 4.
    expect(storyOfDay(new Date(2026, 11, 31, 12), list)).toBe(50);
  });

  it('gives every day across a daylight-saving change its own index', () => {
    const picks = Array.from({ length: 12 }, (_, i) => storyOfDay(new Date(2026, 2, 20 + i, 12), list));
    expect(new Set(picks).size).toBe(12);
  });
});
