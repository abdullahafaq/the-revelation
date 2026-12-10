import { describe, expect, it } from 'vitest';
import { PROFILE_ROAD_D, roadY, signPosition, stopPositions } from './road-shape.ts';

describe('roadY', () => {
  it('follows the board road: starts high-left and rises to the right', () => {
    expect(roadY(-20)).toBeCloseTo(104, 0);
    expect(roadY(480)).toBeCloseTo(92, 0);
    expect(roadY(1020)).toBeCloseTo(84, 0);
  });

  it('falls back to the road end past its last point', () => {
    expect(roadY(5000)).toBe(84);
  });
});

describe('stopPositions', () => {
  it('spreads the stops evenly between the board margins, as percentages of the box', () => {
    const wide = stopPositions(8, false);
    expect(wide).toHaveLength(8);
    expect(wide[0]?.left).toBeCloseTo(7, 5);
    expect(wide[7]?.left).toBeCloseTo(93, 5);
    const narrow = stopPositions(5, true);
    expect(narrow[0]?.left).toBeCloseTo(10, 5);
    expect(narrow[4]?.left).toBeCloseTo(90, 5);
  });

  it('puts each stop on the road', () => {
    for (const stop of stopPositions(5, true)) {
      expect(stop.top).toBeCloseTo((roadY(stop.left * 10) / 150) * 100, 5);
    }
  });
});

describe('signPosition', () => {
  it('stands halfway between two stops, on the road', () => {
    const stops = stopPositions(5, true);
    const sign = signPosition(5, true, 2);
    expect(sign.left).toBeCloseTo(((stops[1]?.left ?? 0) + (stops[2]?.left ?? 0)) / 2, 5);
    expect(sign.top).toBeCloseTo((roadY(sign.left * 10) / 150) * 100, 5);
  });
});

describe('PROFILE_ROAD_D', () => {
  it('is the board path', () => {
    expect(PROFILE_ROAD_D.startsWith('M-20 104')).toBe(true);
  });
});
