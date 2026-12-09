import { describe, expect, it } from 'vitest';
import { endSign, nineGroups } from './__fixtures__/groups.ts';
import {
  ESTIMATED_HEADER,
  estimateMobileRoadHeight,
  mobileHeaderSpan,
  mobileLayout,
} from './layout-mobile.ts';
import type { MobileLayoutInput } from './layout-types.ts';

const groups = nineGroups().map((g) => ({ ...g, headerHeight: 300 }));
const input: MobileLayoutInput = {
  width: 390,
  navH: 64,
  groups,
  stopLabelWidth: (id) => 90 + (id % 9) * 14,
  mode: 'rev',
  current: 7,
  endSign,
};
const lay = mobileLayout(input);

/** Room beside a stop for its label, as the board measures it. */
const room = (x: number, size: number, width: number) => ({
  left: x - size / 2 - 22,
  right: width - 10 - (x + size / 2 + 12),
});

describe('mobileLayout', () => {
  it('runs one stop per id down the page', () => {
    expect(lay.stops).toHaveLength(114);
    for (let i = 1; i < lay.stops.length; i++) {
      expect(lay.stops[i]?.y).toBeGreaterThan(lay.stops[i - 1]?.y ?? 0);
    }
    expect(lay.trackW).toBe(390);
    expect(lay.maxX).toBe(0);
    expect(lay.trackH).toBeGreaterThan(lay.stops.at(-1)?.y ?? 0);
  });

  it('starts the road below the chapter chip, faded in, with the first chapter’s year at its start', () => {
    // The chip sits 10 px under the nav's band and is 40 px tall (--journey-chip-top, --journey-chip-h).
    const chipBottom = input.navH + 10 + 40;
    const [[, fadeFrom], [, fadeTo]] = lay.startFade ?? [
      [0, 0],
      [0, 0],
    ];
    expect(fadeFrom).toBeGreaterThan(chipBottom);
    expect(fadeTo).toBeGreaterThan(fadeFrom);
    // The road's first point may sit a few px into the fade's clear band, never under the chip.
    expect(Math.min(...lay.road.points.map(([, y]) => y))).toBeGreaterThan(chipBottom);
    expect(lay.startMark?.year).toBe(groups[0]?.signYear);
    expect(lay.startMark?.y).toBeGreaterThan(chipBottom);
  });

  it('puts no year plate at the juz road’s start', () => {
    expect(mobileLayout({ ...input, mode: 'juz' }).startMark).toBeUndefined();
  });

  it('fades the road out past the end sign, keeping its width to the end', () => {
    const [[, fadeFrom], [, fadeTo]] = lay.endFade;
    expect(fadeFrom).toBeGreaterThan(lay.endSign[1]);
    expect(fadeTo).toBeGreaterThan(fadeFrom);
    expect(Math.max(...lay.road.points.map(([, y]) => y))).toBeLessThanOrEqual(fadeTo);
  });

  it('draws the current stop larger', () => {
    for (const s of lay.stops) expect(s.size).toBe(s.id === 7 ? 40 : 28);
  });

  it('fits every label in the room on its side', () => {
    lay.labels.forEach((label, i) => {
      const s = lay.stops[i];
      if (!s) throw new Error('a label without a stop');
      const r = room(s.x, s.size, 390);
      expect(label.width).toBeLessThanOrEqual(label.side === 'left' ? r.left : r.right);
    });
  });

  it('moves a long name to the side with more room', () => {
    const long = mobileLayout({ ...input, stopLabelWidth: () => 1000 });
    long.labels.forEach((label, i) => {
      const s = long.stops[i];
      if (!s) throw new Error('a label without a stop');
      const r = room(s.x, s.size, 390);
      expect(label.side).toBe(r.right > r.left ? 'right' : 'left');
    });
  });

  it('keeps short names on alternating sides', () => {
    const short = mobileLayout({ ...input, stopLabelWidth: () => 40 });
    expect(short.labels.slice(0, 4).map((l) => l.side)).toEqual(['left', 'right', 'left', 'right']);
  });

  it('places each chapter header above its stops, after the measured header height', () => {
    lay.groups.forEach((g, gi) => {
      const first = lay.stops.find((s) => s.group === gi);
      expect(first?.y).toBe((g.headerTop ?? 0) - 44 + 300 + 70);
    });
    expect(lay.groups[0]?.signAt).toBeNull();
    expect(lay.signs).toHaveLength(groups.length);
  });

  it('lights the road to the current stop', () => {
    const at = lay.road.points[lay.litIndex] ?? [0, 0];
    const stop = lay.stops[lay.currentIndex];
    expect(Math.hypot(at[0] - (stop?.x ?? 0), at[1] - (stop?.y ?? 0))).toBeLessThanOrEqual(8);
  });
});

describe('mobileHeaderSpan', () => {
  it('runs the road past a rendered header to just below it', () => {
    const spanned = mobileLayout({
      ...input,
      groups: groups.map((g) => ({ ...g, headerHeight: mobileHeaderSpan(280) })),
    });
    spanned.groups.forEach((g, gi) => {
      const first = spanned.stops.find((s) => s.group === gi);
      const bottom = (g.headerTop ?? 0) + 280;
      expect((first?.y ?? 0) - bottom).toBe(86);
    });
  });
});

describe('estimateMobileRoadHeight', () => {
  it('lands within 10% of the laid-out road for realistic header heights', () => {
    for (const header of [250, 280, 310]) {
      const laid = mobileLayout({
        ...input,
        groups: groups.map((g) => ({ ...g, headerHeight: mobileHeaderSpan(header) })),
      });
      const estimate = estimateMobileRoadHeight(114, groups.length, ESTIMATED_HEADER) + input.navH;
      expect(Math.abs(estimate - laid.trackH) / laid.trackH).toBeLessThan(0.1);
    }
  });
});
