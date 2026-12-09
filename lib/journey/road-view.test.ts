import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { mobileLayout } from './layout-mobile.ts';
import {
  deskGroupAt,
  edgeFade,
  mobileRoadView,
  pickHolds,
  roadView,
  sameView,
  signReach,
} from './road-view.ts';
import { groupStartX } from './scroll.ts';

const groups = nineGroups();
const at = (current: number | null) =>
  deskLayout({
    width: 1440,
    height: 860,
    mode: 'rev',
    current,
    stopLabelWidth: () => 120,
    endSign,
    groups,
  });

describe('edgeFade', () => {
  it('is fully shown well inside the view', () => {
    expect(edgeFade(200, 400, 1000)).toBe(1);
  });
  it('fades over 54 px at the left edge and 70 px at the right', () => {
    expect(edgeFade(6, 100, 1000)).toBe(0);
    expect(edgeFade(33, 100, 1000)).toBeCloseTo(0.5, 5);
    expect(edgeFade(200, 1000 - 8 - 35, 1000)).toBeCloseTo(0.5, 5);
    expect(edgeFade(200, 1000 - 8, 1000)).toBe(0);
  });
  it('is zero off screen', () => {
    expect(edgeFade(-300, -100, 1000)).toBe(0);
    expect(edgeFade(1200, 1400, 1000)).toBe(0);
  });
});

describe('signReach', () => {
  it('spans the board, 6 px either side, centred or hung right of the post', () => {
    const base = { x: 500, y: 0, name: 'A', year: '610', width: 80, arabic: false };
    expect(signReach({ ...base, center: true })).toEqual([500 + 2.2 - 40 - 6, 500 + 2.2 + 40 + 6]);
    expect(signReach({ ...base, center: false })).toEqual([500 - 8 - 6, 500 - 8 + 80 + 6]);
  });
});

describe('roadView', () => {
  it('names the chapter at the middle of the view, and the scene where the road is heading', () => {
    const layout = at(null);
    const second = layout.groups[1]?.from ?? 0;
    const v = roadView(layout, 0, second);
    expect(v.group).toBe(0);
    expect(v.scene).toBe(1);
    expect(v.paint[0]).toBe(1);
  });

  it('shows the up-next card only while the current stop is in the middle of the view', () => {
    const layout = at(groups[2]?.items[3] ?? 1);
    const cur = layout.stops[layout.currentIndex];
    if (!cur) throw new Error('no current stop');
    expect(roadView(layout, cur.x - layout.focusX, 0).upNext).toBe(true);
    expect(roadView(layout, cur.x - 100, 0).upNext).toBe(false);
    expect(roadView(layout, cur.x - layout.viewW + 100, 0).upNext).toBe(false);
  });

  it('has no up-next card without a current stop', () => {
    expect(roadView(at(null), 0, 0).upNext).toBe(false);
  });

  it('points at the stops still ahead', () => {
    expect(roadView(at(null), 0, 0).hint?.kind).toBe('more');
  });
});

describe('deskGroupAt', () => {
  // A one-stop first chapter and a two-stop last one, too short to reach the middle of the view.
  const short = deskLayout({
    width: 1440,
    height: 860,
    mode: 'rev',
    current: null,
    stopLabelWidth: () => 120,
    endSign,
    groups: groups.map((g, i) =>
      i === 0 ? { ...g, items: g.items.slice(0, 1) } : i === 8 ? { ...g, items: g.items.slice(0, 2) } : g,
    ),
  });
  const last = short.groups.length - 1;

  it('names the first chapter at the road’s start, though the middle of the view is past it', () => {
    expect(short.groups[1]?.from).toBeLessThan(short.viewW / 2);
    expect(deskGroupAt(short, 0)).toBe(0);
  });

  it('names the last chapter at the road’s end', () => {
    expect(deskGroupAt(short, short.maxX)).toBe(last);
  });

  it('names the chapter at the middle of the view in between', () => {
    const third = short.groups[2]?.from ?? 0;
    expect(deskGroupAt(short, third - short.viewW / 2 + 1)).toBe(2);
  });
});

describe('roadView with a chapter picked', () => {
  const layout = at(null);

  it('shows every picked chapter, scene included, where its glide lands', () => {
    layout.groups.forEach((_, g) => {
      const to = groupStartX(layout, g);
      const v = roadView(layout, to, to, { group: g, at: to });
      expect(v.group).toBe(g);
      expect(v.scene).toBe(g);
      expect(v.paint[0]).toBe(g);
    });
  });

  it('shows the pick through the glide, before the road gets there', () => {
    const to = groupStartX(layout, 4);
    expect(roadView(layout, 0, to, { group: 4, at: to }).group).toBe(4);
  });

  it('lets the pick go once the road is sent anywhere else', () => {
    const to = groupStartX(layout, 4);
    const pick = { group: 4, at: to };
    expect(pickHolds(pick, to + 0.3)).toBe(true);
    expect(pickHolds(pick, to + 40)).toBe(false);
    expect(pickHolds(null, to)).toBe(false);
    expect(roadView(layout, to, to + 4000, pick).group).toBe(deskGroupAt(layout, to));
  });
});

describe('sameView', () => {
  it('compares field by field, paint included', () => {
    const layout = at(null);
    const a = roadView(layout, 0, 0);
    expect(sameView(a, roadView(layout, 0, 0))).toBe(true);
    expect(sameView(a, { ...a, paint: [...a.paint, 8] })).toBe(false);
    expect(sameView(a, { ...a, hint: null })).toBe(false);
  });
});

describe('mobileRoadView', () => {
  const layout = mobileLayout({
    width: 390,
    navH: 76,
    mode: 'rev',
    current: null,
    stopLabelWidth: () => 120,
    endSign,
    groups: groups.map((g) => ({ ...g, headerHeight: 300 })),
  });
  const fourth = layout.groups[3]?.from ?? 0;

  it('names the chapter at the middle of the screen', () => {
    expect(mobileRoadView(layout, fourth - 400, fourth - 400, 844).group).toBe(3);
    expect(mobileRoadView(layout, fourth - 450, fourth - 450, 844).group).toBe(2);
  });

  it('judges the scene and the paintings where the page is heading', () => {
    const v = mobileRoadView(layout, 0, fourth, 844);
    expect(v.group).toBe(0);
    expect(v.scene).toBe(3);
    expect(v.paint.slice(0, 2)).toEqual([3, 4]);
    expect(v.paint).not.toContain(0);
  });

  it('has no hint and no up-next card', () => {
    const v = mobileRoadView(layout, 0, 0, 844);
    expect(v.hint).toBeNull();
    expect(v.upNext).toBe(false);
  });
});
