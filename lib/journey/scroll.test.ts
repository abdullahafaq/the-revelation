import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { mobileLayout } from './layout-mobile.ts';
import { clampScroll, nearestStopAt } from './scroll.ts';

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
