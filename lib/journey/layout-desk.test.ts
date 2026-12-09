import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import type { DeskLayoutInput } from './layout-types.ts';
import { stopYears } from './strip.ts';

const groups = nineGroups();
const years = stopYears(
  groups.map((g, i) => ({ start: 610 + i * 2.4, end: 610 + (i + 1) * 2.4, surahs: g.items })),
);
const input: DeskLayoutInput = {
  width: 1440,
  height: 860,
  groups,
  stopLabelWidth: (id) => 110 + (id % 7) * 12,
  mode: 'rev',
  current: 40,
  years: (id) => years.get(id) ?? 0,
  endSign,
};
const lay = deskLayout(input);

describe('deskLayout', () => {
  it('places one stop per id, left to right in road order', () => {
    expect(lay.stops).toHaveLength(114);
    expect(lay.stops.map((s) => s.id)).toEqual(groups.flatMap((g) => g.items));
    for (let i = 1; i < lay.stops.length; i++) {
      expect(lay.stops[i]?.x).toBeGreaterThan(lay.stops[i - 1]?.x ?? 0);
    }
  });

  it('spaces stops 176 apart, with 250 more between chapters', () => {
    for (let i = 1; i < lay.stops.length; i++) {
      const a = lay.stops[i - 1];
      const b = lay.stops[i];
      const gap = (b?.x ?? 0) - (a?.x ?? 0);
      expect(gap).toBe(a?.group === b?.group ? 176 : 176 + 250);
    }
    expect(lay.stops[0]?.x).toBe(230);
  });

  it('uses the juz spacing on the juz road', () => {
    const juz = deskLayout({ ...input, mode: 'juz', current: null });
    expect((juz.stops[1]?.x ?? 0) - (juz.stops[0]?.x ?? 0)).toBe(244);
    expect(juz.stopStep).toBe(244);
  });

  it('scrolls as far as the track is wider than the view', () => {
    expect(lay.maxX).toBe(Math.max(0, lay.trackW - lay.viewW));
    expect(lay.maxX).toBeGreaterThan(0);
  });

  it('draws the current stop larger', () => {
    for (const s of lay.stops) expect(s.size).toBe(s.id === 40 ? 44 : 30);
    expect(lay.stops[lay.currentIndex]?.id).toBe(40);
  });

  it('maps the road to the strip and back', () => {
    const { toStrip, fromStrip } = lay;
    if (!toStrip || !fromStrip) throw new Error('the desktop layout has a strip');
    for (const f of [0, 0.25, 0.5, 1]) expect(toStrip(fromStrip(f))).toBeCloseTo(f, 6);
    let last = -1;
    for (let x = 0; x <= lay.trackW; x += 97) {
      const f = toStrip(x);
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
  });

  it('keeps labels above the road clear of the road beneath them', () => {
    const hw = 16;
    lay.labels.forEach((label) => {
      if (label.side !== 'above' || !label.box) return;
      const box = label.box;
      for (const [x, y] of lay.road.points) {
        if (x >= box.left && x <= box.right) expect(box.bottom).toBeLessThanOrEqual(y - hw);
      }
    });
    expect(lay.labels.filter((l) => l.side === 'above')).toHaveLength(57);
  });

  it('puts a sign at every chapter boundary and one at the end', () => {
    expect(lay.signs).toHaveLength(groups.length);
    expect(lay.groups[0]?.signAt).toBeNull();
    expect(lay.groups.slice(1).every((g) => g.signAt !== null)).toBe(true);
    expect(lay.signs.at(-1)?.name).toBe(endSign.name);
  });

  it('lights the road up to the current stop, or all of it when there is none', () => {
    const at = lay.road.points[lay.litIndex] ?? [0, 0];
    const stop = lay.stops[lay.currentIndex];
    expect(Math.abs(at[0] - (stop?.x ?? 0))).toBeLessThanOrEqual(8);
    const done = deskLayout({ ...input, current: null });
    expect(done.currentIndex).toBe(-1);
    expect(done.litIndex).toBe(done.road.points.length - 1);
    expect(done.pools).toHaveLength(0);
    expect(lay.pools.length).toBeGreaterThan(0);
  });

  it('gives each stop an extent that covers its label', () => {
    expect(lay.extents).toHaveLength(114);
    lay.extents?.forEach(([l, r], i) => {
      const box = lay.labels[i]?.box;
      expect(l).toBeLessThanOrEqual(box?.left ?? 0);
      expect(r).toBeGreaterThanOrEqual(box?.right ?? 0);
    });
  });

  it('is the same layout for the same input', () => {
    expect(JSON.stringify(deskLayout(input))).toBe(JSON.stringify(lay));
  });
});
