import { describe, expect, it } from 'vitest';
import {
  coastAt,
  followStep,
  glideAt,
  normalizeWheel,
  projectMomentum,
  releaseVelocity,
  rubberBand,
} from './physics.ts';

describe('normalizeWheel', () => {
  it('scales line deltas by 36', () => {
    expect(normalizeWheel({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 1000)).toBe(108);
  });
  it('scales page deltas by the view width', () => {
    expect(normalizeWheel({ deltaX: 0, deltaY: 1, deltaMode: 2 }, 900)).toBe(900);
  });
  it('lets the larger horizontal trackpad delta win', () => {
    expect(normalizeWheel({ deltaX: -40, deltaY: 6, deltaMode: 0 }, 1000)).toBe(-40);
  });
  it('is zero without movement', () => {
    expect(normalizeWheel({ deltaX: 0, deltaY: 0, deltaMode: 0 }, 1000)).toBe(0);
  });
});

describe('projectMomentum', () => {
  it('throws the position forward by v·r/(1−r)', () => {
    expect(projectMomentum(0, 1)).toBeCloseTo(499, 0);
    expect(projectMomentum(100, -1)).toBeCloseTo(-399, 0);
  });
  it('stays put without velocity', () => {
    expect(projectMomentum(250, 0)).toBe(250);
  });
});

describe('rubberBand', () => {
  it('resists, and never reaches the dimension', () => {
    expect(rubberBand(50, 800)).toBeLessThan(50);
    expect(rubberBand(1e6, 800)).toBeLessThan(800);
  });
  it('keeps the sign and is monotonic', () => {
    expect(rubberBand(-50, 800)).toBeCloseTo(-rubberBand(50, 800), 6);
    expect(rubberBand(100, 800)).toBeGreaterThan(rubberBand(50, 800));
  });
});

describe('followStep', () => {
  it('converges and snaps when close', () => {
    let cur = 0;
    for (let i = 0; i < 200; i++) cur = followStep(cur, 100, 16.7);
    expect(cur).toBe(100);
  });
  it('closes about 16% of the gap in one 16.7 ms frame', () => {
    expect(followStep(0, 100, 1000 / 60)).toBeCloseTo(16, 0);
  });
  it('two 8 ms steps match one 16 ms step', () => {
    const twice = followStep(followStep(0, 100, 8), 100, 8);
    expect(twice).toBeCloseTo(followStep(0, 100, 16), 6);
  });
});

describe('glideAt', () => {
  it('starts at from and ends at to for both curves', () => {
    for (const long of [true, false]) {
      expect(glideAt(10, 90, 0, long)).toBe(10);
      expect(glideAt(10, 90, 1, long)).toBe(90);
    }
  });
  it('eases out when long and in-out otherwise', () => {
    expect(glideAt(0, 100, 0.5, true)).toBeCloseTo(87.5, 6);
    expect(glideAt(0, 100, 0.5, false)).toBeCloseTo(50, 6);
  });
});

describe('releaseVelocity', () => {
  it('uses only the last 100 ms', () => {
    const samples = [
      { t: 0, x: 0 },
      { t: 900, x: 500 },
      { t: 950, x: 510 },
      { t: 1000, x: 520 },
    ];
    expect(releaseVelocity(samples, 1000)).toBeCloseTo(0.2, 6);
  });
  it('is zero under 0.1 px/ms', () => {
    expect(
      releaseVelocity(
        [
          { t: 950, x: 0 },
          { t: 1000, x: 4 },
        ],
        1000,
      ),
    ).toBe(0);
  });
  it('is zero when the pointer rested before release or has one sample', () => {
    expect(
      releaseVelocity(
        [
          { t: 0, x: 0 },
          { t: 50, x: 90 },
        ],
        400,
      ),
    ).toBe(0);
    expect(releaseVelocity([{ t: 990, x: 0 }], 1000)).toBe(0);
  });
});

describe('coastAt', () => {
  it('leaves at the release velocity and lands on the projected point', () => {
    const to = projectMomentum(0, 1);
    expect(coastAt(0, to, 0)).toBe(0);
    expect(coastAt(0, to, 1)).toBeCloseTo(1, 1);
    expect(coastAt(0, to, 10_000)).toBeCloseTo(to, 0);
  });
  it('slows down all the way', () => {
    const a = coastAt(0, 500, 100) - coastAt(0, 500, 0);
    const b = coastAt(0, 500, 600) - coastAt(0, 500, 500);
    expect(b).toBeLessThan(a);
  });
});
