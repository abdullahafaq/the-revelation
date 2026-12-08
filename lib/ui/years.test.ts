import { describe, expect, it } from 'vitest';
import {
  dissolveAmount,
  easeOutCubic,
  stopIndex,
  stopProgress,
  timelinePercent,
  yearPercent,
} from './years.ts';

const years = [610, 613, 622, 624, 632];

describe('the 23 years', () => {
  it('moves through five stops in the first 80% of the scroll', () => {
    expect(stopIndex(0, 5)).toBe(0);
    expect(stopIndex(0.17, 5)).toBe(1);
    expect(stopIndex(0.79, 5)).toBe(4);
    expect(stopIndex(1, 5)).toBe(4);
    expect(stopIndex(-1, 5)).toBe(0);
  });

  it('lands inside the stop each timeline dot points at', () => {
    for (let i = 0; i < 5; i++) expect(stopIndex(stopProgress(i, 5), 5)).toBe(i);
  });

  it('fills the timeline by year, and fully on the last stop', () => {
    expect(timelinePercent(0, years)).toBe(0);
    expect(timelinePercent(0.16, years)).toBeCloseTo(yearPercent(613, years));
    expect(timelinePercent(0.79, years)).toBe(100);
  });

  it('dissolves to ivory only at the very end', () => {
    expect(dissolveAmount(0.8)).toBe(0);
    expect(dissolveAmount(0.935)).toBeCloseTo(0.5);
    expect(dissolveAmount(1)).toBe(1);
  });

  it('eases the count-up out', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});
