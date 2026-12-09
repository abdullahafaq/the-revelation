import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { canScroll, dragX, focusGlideX, roadKey, stopKey, stripSeekX, wheelTarget } from './road-input.ts';
import { stopYears } from './strip.ts';

const groups = nineGroups();
const chapters = groups.map((g, i) => ({ start: 610 + i * 2.4, end: 612.4 + i * 2.4, surahs: g.items }));
const years = stopYears(chapters);
const layout = deskLayout({
  width: 1440,
  height: 860,
  mode: 'rev',
  current: null,
  stopLabelWidth: () => 120,
  endSign,
  groups,
  years: (id) => years.get(id) ?? 632,
});

describe('wheelTarget', () => {
  const base = { horizontal: false, maxX: 5000, pageScrolled: false };
  it('moves the road by the wheel', () => {
    expect(wheelTarget({ ...base, aim: 1000, delta: 120 })).toBe(1120);
    expect(wheelTarget({ ...base, aim: 1000, delta: -120 })).toBe(880);
  });
  it('stops at the ends', () => {
    expect(wheelTarget({ ...base, aim: 50, delta: -120 })).toBe(0);
    expect(wheelTarget({ ...base, aim: 4950, delta: 120 })).toBe(5000);
  });
  it('lets a vertical wheel through at the ends, so the page can scroll', () => {
    expect(wheelTarget({ ...base, aim: 0, delta: -120 })).toBeNull();
    expect(wheelTarget({ ...base, aim: 5000, delta: 120 })).toBeNull();
  });
  it('keeps a sideways swipe at the ends, so the browser does not go back a page', () => {
    expect(wheelTarget({ ...base, horizontal: true, aim: 0, delta: -120 })).toBe(0);
    expect(wheelTarget({ ...base, horizontal: true, aim: 5000, delta: 120 })).toBe(5000);
  });
  it('lets the page scroll back up before the road moves', () => {
    expect(wheelTarget({ ...base, aim: 5000, delta: -120, pageScrolled: true })).toBeNull();
    expect(wheelTarget({ ...base, aim: 2000, delta: 120, pageScrolled: true })).toBe(2120);
  });
});

describe('canScroll', () => {
  const box = { scrollTop: 0, scrollHeight: 600, clientHeight: 400 };
  it('keeps the wheel for a list that can still scroll that way', () => {
    expect(canScroll(box, 120)).toBe(true);
    expect(canScroll({ ...box, scrollTop: 100 }, -120)).toBe(true);
  });
  it("hands the wheel on at the list's ends and when it cannot scroll at all", () => {
    expect(canScroll(box, -120)).toBe(false);
    expect(canScroll({ ...box, scrollTop: 200 }, 120)).toBe(false);
    expect(canScroll({ scrollTop: 0, scrollHeight: 300, clientHeight: 300 }, 120)).toBe(false);
  });
});

describe('wheelTarget over the card', () => {
  it("still moves the road mid-way: only the road's ends let the wheel through", () => {
    expect(wheelTarget({ aim: 2000, delta: 120, horizontal: false, maxX: 5000, pageScrolled: false })).toBe(
      2120,
    );
  });
});

describe('dragX', () => {
  it('follows the pointer one to one inside the road', () => {
    expect(dragX(1000, 200, 5000, 1100)).toBe(800);
  });
  it('resists past either end', () => {
    const before = dragX(100, 300, 5000, 1100);
    expect(before).toBeLessThan(0);
    expect(before).toBeGreaterThan(-200);
    const after = dragX(4900, -300, 5000, 1100);
    expect(after).toBeGreaterThan(5000);
    expect(after).toBeLessThan(5200);
  });
});

describe('stopKey', () => {
  it('moves to the next and previous stop, and to the first and last', () => {
    expect(stopKey('ArrowRight', 4, 114)).toBe(5);
    expect(stopKey('ArrowLeft', 4, 114)).toBe(3);
    expect(stopKey('Home', 40, 114)).toBe(0);
    expect(stopKey('End', 40, 114)).toBe(113);
  });
  it('stays put at the ends, and ignores other keys', () => {
    expect(stopKey('ArrowLeft', 0, 114)).toBe(0);
    expect(stopKey('ArrowRight', 113, 114)).toBe(113);
    expect(stopKey('a', 3, 114)).toBeNull();
  });
  it('takes ↑/↓ too on the road down the page, and leaves them to the page otherwise', () => {
    expect(stopKey('ArrowDown', 4, 114, true)).toBe(5);
    expect(stopKey('ArrowUp', 4, 114, true)).toBe(3);
    expect(stopKey('ArrowRight', 4, 114, true)).toBe(5);
    expect(stopKey('ArrowDown', 4, 114)).toBeNull();
    expect(stopKey('ArrowUp', 4, 114)).toBeNull();
  });
});

describe('roadKey', () => {
  it('steps a stop with the arrows and most of a view with Page keys', () => {
    expect(roadKey('ArrowRight', layout)).toEqual({ kind: 'nudge', by: layout.stopStep });
    expect(roadKey('ArrowLeft', layout)).toEqual({ kind: 'nudge', by: -layout.stopStep });
    expect(roadKey('PageDown', layout)).toEqual({ kind: 'nudge', by: layout.viewW * 0.8 });
    expect(roadKey('PageUp', layout)).toEqual({ kind: 'nudge', by: -layout.viewW * 0.8 });
  });
  it('glides to the start and the end with Home and End', () => {
    expect(roadKey('Home', layout)).toEqual({ kind: 'glide', to: 0 });
    expect(roadKey('End', layout)).toEqual({ kind: 'glide', to: layout.maxX });
    expect(roadKey('Enter', layout)).toBeNull();
  });
});

describe('focusGlideX', () => {
  it('brings a stop near an edge to the focus line', () => {
    const s = layout.stops[30];
    if (!s) throw new Error('no stop');
    expect(focusGlideX(layout, 30, s.x - 40)).toBeCloseTo(s.x - layout.focusX, 5);
    expect(focusGlideX(layout, 30, s.x - layout.viewW + 60)).toBeCloseTo(s.x - layout.focusX, 5);
  });
  it('leaves a stop that is well in view', () => {
    const s = layout.stops[30];
    if (!s) throw new Error('no stop');
    expect(focusGlideX(layout, 30, s.x - 400)).toBeNull();
  });
});

describe('stripSeekX', () => {
  it('centres the view on the picked point of the strip', () => {
    const x = stripSeekX(layout, 0.5);
    expect(x).not.toBeNull();
    expect(layout.toStrip?.((x ?? 0) + layout.viewW / 2)).toBeCloseTo(0.5, 2);
  });
  it('clamps to the road', () => {
    expect(stripSeekX(layout, 0)).toBe(0);
    expect(stripSeekX(layout, 1)).toBe(layout.maxX);
  });
});
