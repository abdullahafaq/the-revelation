import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import { cardPlace, coversHeader } from './card-place.ts';
import { deskLayout } from './layout-desk.ts';
import { arrivalX } from './scroll.ts';

// Any card width will do; the page reads the real one from its token.
const CARD_W = 300;
const layout = deskLayout({
  width: 1440,
  height: 860,
  mode: 'rev',
  current: null,
  stopLabelWidth: () => 140,
  endSign,
  groups: nineGroups(),
});

describe('cardPlace', () => {
  it('centres the card over its stop when there is room', () => {
    const i = 30;
    const s = layout.stops[i];
    if (!s) throw new Error('no stop');
    const x = s.x - layout.viewW / 2;
    const p = cardPlace(layout, i, x, CARD_W);
    expect(p.left).toBeCloseTo(s.x - CARD_W / 2, 5);
    expect(p.lineX).toBeCloseTo(CARD_W / 2, 5);
  });

  it('stays inside the view for the first and the last stop', () => {
    for (const i of [0, layout.stops.length - 1]) {
      const s = layout.stops[i];
      if (!s) throw new Error('no stop');
      const x = arrivalX({ ...layout, currentIndex: i });
      const p = cardPlace(layout, i, x, CARD_W);
      expect(p.left - x).toBeGreaterThanOrEqual(12);
      expect(p.left + CARD_W - x).toBeLessThanOrEqual(layout.viewW - 12);
      expect(p.lineX).toBeGreaterThanOrEqual(0);
      expect(p.lineX).toBeLessThanOrEqual(CARD_W);
    }
  });

  it('sits above its stop and above any label above the road under it', () => {
    const i = 41;
    const s = layout.stops[i];
    if (!s) throw new Error('no stop');
    const p = cardPlace(layout, i, s.x - 400, CARD_W);
    expect(p.top).toBeLessThanOrEqual(s.y - s.size / 2 - 12);
    for (const label of layout.labels) {
      const box = label.box;
      if (box && label.side === 'above' && box.right > p.left - 10 && box.left < p.left + CARD_W + 10) {
        expect(p.top).toBeLessThanOrEqual(box.top - 10);
      }
    }
    expect(p.lineH).toBeCloseTo(s.y - s.size / 2 - 4 - p.top, 5);
  });
});

describe('coversHeader', () => {
  const header = { left: 28, right: 508, top: 110, bottom: 440 };
  it('dims the header when the card reaches into it', () => {
    expect(coversHeader({ left: 400, right: 700, top: 300, bottom: 520 }, header)).toBe(true);
  });
  it('leaves it when the card is clear to the right or below', () => {
    expect(coversHeader({ left: 530, right: 830, top: 300, bottom: 520 }, header)).toBe(false);
    expect(coversHeader({ left: 100, right: 400, top: 450, bottom: 700 }, header)).toBe(false);
  });
});
