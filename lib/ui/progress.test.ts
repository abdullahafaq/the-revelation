import { describe, expect, it } from 'vitest';
import { clampUnit, ringCircumference, ringDashOffset, toPercent } from './progress';

describe('progress maths', () => {
  it('clamps to 0..1', () => {
    expect(clampUnit(-1)).toBe(0);
    expect(clampUnit(2)).toBe(1);
    expect(clampUnit(Number.NaN)).toBe(0);
    expect(clampUnit(0.4)).toBe(0.4);
  });

  it('leaves the whole ring undrawn at 0 and none at 1', () => {
    expect(ringDashOffset(0, 10)).toBeCloseTo(ringCircumference(10));
    expect(ringDashOffset(1, 10)).toBe(0);
    expect(ringDashOffset(0.5, 10)).toBeCloseTo(ringCircumference(10) / 2);
  });

  it('clamps out-of-range ring values', () => {
    expect(ringDashOffset(3, 10)).toBe(0);
    expect(ringDashOffset(-3, 10)).toBeCloseTo(ringCircumference(10));
  });

  it('rounds to a whole percent', () => {
    expect(toPercent(0.456)).toBe(46);
    expect(toPercent(5)).toBe(100);
  });
});
