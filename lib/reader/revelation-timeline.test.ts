import { describe, expect, it } from 'vitest';
import { MAKKAH_PERCENT, momentYear, timelinePercent } from './revelation-timeline.ts';

describe('momentYear', () => {
  it('reads the first year inside the 23 years, however it is written', () => {
    expect(momentYear('~617')).toBe(617);
    expect(momentYear('c. 615')).toBe(615);
    expect(momentYear('622–624')).toBe(622);
  });

  it('is null without a year, or for one outside revelation', () => {
    expect(momentYear('Early Makkah')).toBeNull();
    expect(momentYear('600')).toBeNull();
    expect(momentYear('640')).toBeNull();
  });
});

describe('timelinePercent', () => {
  it('runs 0 to 100 from the first revelation to the last, clamped', () => {
    expect(timelinePercent(610)).toBe(0);
    expect(timelinePercent(632)).toBe(100);
    expect(timelinePercent(700)).toBe(100);
    expect(timelinePercent(621)).toBe(50);
  });

  it('puts the Hijrah a little past the middle', () => {
    expect(MAKKAH_PERCENT).toBeCloseTo(54.55, 1);
  });
});
