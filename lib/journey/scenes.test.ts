import { describe, expect, it } from 'vitest';
import { paintingGroups } from './scenes.ts';

const group = (from: number) => ({ id: 0, items: [], from, signAt: null });
// Groups start at -∞, 2000, 2400, 6000 and 20000; the view is 1000 wide.
const layout = {
  viewW: 1000,
  groups: [group(Number.NEGATIVE_INFINITY), group(2000), group(2400), group(6000), group(20000)],
};

describe('paintingGroups', () => {
  it('starts with the group in view, then the next one', () => {
    expect(paintingGroups(layout, 0).slice(0, 2)).toEqual([0, 1]);
    expect(paintingGroups(layout, 6500).slice(0, 2)).toEqual([3, 4]);
  });

  it('adds groups within one view of the part on screen', () => {
    expect(paintingGroups(layout, 0)).toEqual([0, 1]);
    expect(paintingGroups(layout, 500)).toEqual([0, 1, 2]);
  });

  it('leaves far groups out', () => {
    expect(paintingGroups(layout, 9000)).toEqual([3, 4]);
    expect(paintingGroups(layout, 9000)).not.toContain(2);
  });

  it('has no next group at the end of the road', () => {
    expect(paintingGroups(layout, 30000)).toEqual([4]);
  });
});
