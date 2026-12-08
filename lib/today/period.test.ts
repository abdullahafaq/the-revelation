import { describe, expect, it } from 'vitest';
import { todayClock } from './period.ts';

// The same shape as content/today.json; tests check the rule, not the content's values.
const content = {
  periods: [
    { id: 'dawn', from: '03:00', scene: 's.a', ink: 'light' },
    { id: 'day', from: '06:00', scene: 's.b', ink: 'dark' },
    { id: 'evening', from: '16:00', scene: 's.c', ink: 'light' },
    { id: 'night', from: '19:30', scene: 's.d', ink: 'light' },
  ],
  greetings: [
    { from: '03:00', copy: 'morning' },
    { from: '12:00', copy: 'afternoon' },
    { from: '16:00', copy: 'evening' },
    { from: '19:30', copy: 'night' },
  ],
} as const;

const at = (h: number, m: number) => new Date(2026, 11, 8, h, m);
const clock = (h: number, m: number) => todayClock(at(h, m), content);

describe('todayClock', () => {
  it.each([
    [0, 0, 'night', 3],
    [2, 59, 'night', 3],
    [3, 0, 'dawn', 0],
    [4, 30, 'dawn', 0],
    [5, 59, 'dawn', 0],
    [6, 0, 'day', 0],
    [11, 59, 'day', 0],
    [12, 0, 'day', 1],
    [15, 59, 'day', 1],
    [16, 0, 'evening', 2],
    [19, 29, 'evening', 2],
    [19, 30, 'night', 3],
    [23, 59, 'night', 3],
  ])('%i:%i is %s with greeting %i', (h, m, period, greeting) => {
    expect(clock(h, m)).toEqual({ period, greeting });
  });

  it('takes a previewed period and the greeting from its start', () => {
    expect(todayClock(at(14, 0), content, 'dawn')).toEqual({ period: 'dawn', greeting: 0 });
    expect(todayClock(at(22, 0), content, 'day')).toEqual({ period: 'day', greeting: 0 });
    expect(todayClock(at(9, 0), content, 'night')).toEqual({ period: 'night', greeting: 3 });
  });
});
