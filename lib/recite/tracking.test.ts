import { describe, expect, it } from 'vitest';
import { computeAutoScrollTarget, computePillGeometry, stepSmoothScroll } from './tracking.ts';

describe('computePillGeometry', () => {
  it('maps word rect into container coordinates with padding', () => {
    const word = { left: 420, top: 310, width: 64, height: 38 };
    const container = { left: 100, top: 200, width: 820, height: 1200 };
    expect(computePillGeometry(word, container, 6, 3)).toEqual({
      x: 314,
      y: 107,
      width: 76,
      height: 44,
    });
  });

  it('rounds sub-pixel coordinates to 0.1 px and never returns negative dimensions', () => {
    const word = { left: 10.26, top: 20.74, width: 0, height: 0 };
    const container = { left: 10, top: 20, width: 500, height: 500 };
    expect(computePillGeometry(word, container, 0, 0)).toEqual({
      x: 0.3,
      y: 0.7,
      width: 0,
      height: 0,
    });
  });
});

describe('computeAutoScrollTarget', () => {
  it('places the active line centre at 40% of the viewport height', () => {
    // Element top 1000, height 60 -> centre 1030. Viewport 800 * 0.4 = 320 -> target 710.
    expect(computeAutoScrollTarget(1000, 60, 800, 0.4, 3000)).toBe(710);
  });

  it('clamps to 0 near the top of the document', () => {
    expect(computeAutoScrollTarget(100, 40, 800, 0.4, 3000)).toBe(0);
  });

  it('clamps to maxScroll near the bottom of the document', () => {
    expect(computeAutoScrollTarget(3500, 40, 800, 0.4, 2400)).toBe(2400);
  });
});

describe('stepSmoothScroll', () => {
  it('eases smoothly toward the target', () => {
    const step = stepSmoothScroll(100, 200, 0.15);
    expect(step.done).toBe(false);
    expect(step.nextY).toBeCloseTo(115);
  });

  it('snaps and finishes when within 0.75 px of target', () => {
    const step = stepSmoothScroll(199.4, 200, 0.15);
    expect(step).toEqual({ nextY: 200, done: true });
  });
});
