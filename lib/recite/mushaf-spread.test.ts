import { describe, expect, it } from 'vitest';
import {
  adjacentPagesToPreload,
  nextSpreadPage,
  prevSpreadPage,
  spreadContains,
  spreadForPage,
  turnDecision,
} from './mushaf-spread.ts';

describe('mushaf-spread', () => {
  it('computes RTL spreads for two-page and single-page modes', () => {
    expect(spreadForPage(1, true)).toEqual({ rightPage: 1, leftPage: 2 });
    expect(spreadForPage(2, true)).toEqual({ rightPage: 1, leftPage: 2 });
    expect(spreadForPage(582, true)).toEqual({ rightPage: 581, leftPage: 582 });
    expect(spreadForPage(604, true)).toEqual({ rightPage: 603, leftPage: 604 });
    expect(spreadForPage(582, false)).toEqual({ rightPage: 582, leftPage: null });
  });

  it('steps next and previous spreads cleanly and clamps at bounds', () => {
    expect(prevSpreadPage(1, true)).toBeNull();
    expect(nextSpreadPage(1, true)).toBe(3);
    expect(prevSpreadPage(3, true)).toBe(1);
    expect(nextSpreadPage(603, true)).toBeNull();
    expect(nextSpreadPage(1, false)).toBe(2);
    expect(prevSpreadPage(1, false)).toBeNull();
    expect(nextSpreadPage(604, false)).toBeNull();
  });

  it('decides none, turn-next, turn-prev, or fade based on spread distance', () => {
    expect(turnDecision(1, 2, true)).toBe('none');
    expect(turnDecision(1, 3, true)).toBe('turn-next');
    expect(turnDecision(3, 1, true)).toBe('turn-prev');
    expect(turnDecision(1, 50, true)).toBe('fade');
    expect(turnDecision(10, 11, false)).toBe('turn-next');
    expect(turnDecision(10, 9, false)).toBe('turn-prev');
    expect(turnDecision(10, 20, false)).toBe('fade');
  });

  it('checks spread membership and preloads adjacent spreads', () => {
    expect(spreadContains({ rightPage: 3, leftPage: 4 }, 4)).toBe(true);
    expect(spreadContains({ rightPage: 3, leftPage: 4 }, 5)).toBe(false);
    expect(adjacentPagesToPreload(3, true)).toEqual([1, 2, 5, 6]);
    expect(adjacentPagesToPreload(1, false)).toEqual([2]);
  });
});
