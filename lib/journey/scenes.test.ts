import { describe, expect, it } from 'vitest';
import { paintingGroups } from './scenes.ts';

const group = (from: number) => ({ id: 0, items: [], from, signAt: null });
// Groups start at -∞, 2000, 2400, 6000 and 20000; the view is 1000 wide.
const layout = {
  viewW: 1000,
  groups: [group(Number.NEGATIVE_INFINITY), group(2000), group(2400), group(6000), group(20000)],
};

describe('paintingGroups', () => {
  it('is the group in view, then the next one', () => {
    expect(paintingGroups(layout, 0)).toEqual([0, 1]);
    expect(paintingGroups(layout, 6500)).toEqual([3, 4]);
  });

  it('leaves out a short group just ahead and the tail of the one passed, so a load asks for two', () => {
    expect(paintingGroups(layout, 500)).toEqual([0, 1]);
    expect(paintingGroups(layout, 2300)).toEqual([2, 3]);
  });

  it('has no next group at the end of the road', () => {
    expect(paintingGroups(layout, 30000)).toEqual([4]);
  });
});
