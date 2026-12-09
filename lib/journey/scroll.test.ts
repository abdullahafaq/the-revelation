import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { mobileLayout } from './layout-mobile.ts';
import {
  anchoredTop,
  anchoredX,
  arrivalTop,
  arrivalX,
  chapterTop,
  clampScroll,
  groupStartX,
  nearestStopAt,
  stopTop,
  stopX,
} from './scroll.ts';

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

describe('stopX', () => {
  it('brings any stop to the focus line, within the road', () => {
    const s = desk.stops[40];
    expect(stopX(desk, 40)).toBeCloseTo((s?.x ?? 0) - desk.focusX);
    expect(stopX(desk, 0)).toBe(0);
    expect(stopX(desk, 113)).toBeLessThanOrEqual(desk.maxX);
  });
});

const mobileAt = (current: number | null, headerHeight = 300) =>
  mobileLayout({
    ...base,
    current,
    width: 390,
    navH: 64,
    groups: nineGroups().map((g) => ({ ...g, headerHeight })),
  });

describe('arrivalTop', () => {
  it('scrolls the current stop to 46 % of the viewport', () => {
    const id = nineGroups()[4]?.items[3] ?? 0;
    const lay = mobileAt(id);
    const s = lay.stops[lay.currentIndex];
    expect(arrivalTop(lay, 844)).toBeCloseTo((s?.y ?? 0) - 844 * 0.46);
  });

  it('goes to the last stop when there is no current one', () => {
    expect(arrivalTop(mobile, 844)).toBeCloseTo((mobile.stops.at(-1)?.y ?? 0) - 844 * 0.46);
  });

  it('never scrolls above the page', () => {
    const first = nineGroups()[0]?.items[0] ?? 0;
    expect(arrivalTop(mobileAt(first), 4000)).toBe(0);
  });
});

describe('stopTop', () => {
  it('puts a stop at a given height on screen', () => {
    const s = mobile.stops[60];
    expect(stopTop(mobile, 60, 422)).toBeCloseTo((s?.y ?? 0) - 422);
    expect(stopTop(mobile, 0, 2000)).toBe(0);
  });
});

describe('anchoredTop', () => {
  it('keeps the stop nearest the middle of the screen at the same height', () => {
    const taller = mobileAt(null, 420);
    const top = 9000;
    const i = nearestStopAt(top + 844 / 2, mobile);
    const before = (mobile.stops[i]?.y ?? 0) - top;
    const next = anchoredTop(mobile, top, 844, taller);
    expect((taller.stops[i]?.y ?? 0) - next).toBeCloseTo(before);
  });

  it('never scrolls above the page', () => {
    expect(anchoredTop(mobileAt(null, 420), 0, 844, mobile)).toBeGreaterThanOrEqual(0);
  });
});

describe('chapterTop', () => {
  it("brings a chapter's header to 112 px under the nav (the board's goGroup)", () => {
    const g = mobile.groups[3];
    expect(chapterTop(mobile, 3, 64)).toBe((g?.headerTop ?? 0) - 64 - 112);
  });

  it('stops at the top of the page', () => {
    expect(chapterTop(mobile, 0, 200)).toBe(0);
  });
});
