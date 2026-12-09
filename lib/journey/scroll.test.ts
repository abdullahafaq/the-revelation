import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { mobileLayout } from './layout-mobile.ts';
import { anchoredX, arrivalX, clampScroll, groupStartX, nearestStopAt } from './scroll.ts';

const base = { stopLabelWidth: () => 120, mode: 'rev' as const, current: null, endSign };
const desk = deskLayout({ ...base, width: 1440, height: 860, groups: nineGroups() });
const mobile = mobileLayout({
  ...base,
  width: 390,
  navH: 64,
  groups: nineGroups().map((g) => ({ ...g, headerHeight: 300 })),
});

describe('clampScroll', () => {
  it('stops at the start and the end of the road', () => {
    expect(clampScroll(-5, desk)).toBe(0);
    expect(clampScroll(desk.maxX + 5, desk)).toBe(desk.maxX);
    expect(clampScroll(300, desk)).toBe(300);
  });
});

describe('nearestStopAt', () => {
  it('finds the stop closest along the road', () => {
    const s = desk.stops[20];
    expect(nearestStopAt((s?.x ?? 0) + 60, desk)).toBe(20);
    expect(nearestStopAt(-1000, desk)).toBe(0);
    expect(nearestStopAt(desk.trackW + 1000, desk)).toBe(113);
  });

  it('measures down the page on mobile', () => {
    const s = mobile.stops[50];
    expect(nearestStopAt((s?.y ?? 0) - 30, mobile)).toBe(50);
  });
});

describe('arrivalX', () => {
  it('brings the current stop to the focus line', () => {
    const groups = nineGroups();
    const id = groups[3]?.items[2] ?? 0;
    const lay = deskLayout({ ...base, current: id, width: 1440, height: 860, groups });
    const s = lay.stops[lay.currentIndex];
    expect(arrivalX(lay)).toBeCloseTo((s?.x ?? 0) - lay.focusX);
  });

  it('goes to the last stop when there is no current one, within the road', () => {
    expect(arrivalX(desk)).toBe(clampScroll((desk.stops.at(-1)?.x ?? 0) - desk.focusX, desk));
  });

  it('clamps at the start of the road', () => {
    const first = nineGroups()[0]?.items[0] ?? 0;
    const lay = deskLayout({ ...base, current: first, width: 1440, height: 860, groups: nineGroups() });
    expect(arrivalX(lay)).toBe(0);
  });
});

describe('anchoredX', () => {
  it('keeps the stop at the focus line in the same place on screen', () => {
    const x = 4000;
    const wider = deskLayout({ ...base, width: 1700, height: 900, groups: nineGroups() });
    const i = nearestStopAt(x + desk.focusX, desk);
    const before = (desk.stops[i]?.x ?? 0) - x;
    const next = anchoredX(desk, x, wider);
    expect((wider.stops[i]?.x ?? 0) - next).toBeCloseTo(before);
  });

  it('stays inside the new road', () => {
    const narrow = deskLayout({ ...base, width: 800, height: 700, groups: nineGroups() });
    expect(anchoredX(desk, desk.maxX, narrow)).toBeLessThanOrEqual(narrow.maxX);
    expect(anchoredX(desk, 0, narrow)).toBeGreaterThanOrEqual(0);
  });
});

describe('groupStartX', () => {
  it("puts a group's first stop a little in from the left", () => {
    const s = desk.stops.find((st) => st.group === 4);
    const x = groupStartX(desk, 4);
    expect((s?.x ?? 0) - x).toBeCloseTo(Math.min(desk.viewW * 0.3, 420));
  });

  it('clamps the first group to the start', () => {
    expect(groupStartX(desk, 0)).toBe(0);
  });
});
