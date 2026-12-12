import { describe, expect, it } from 'vitest';
import { HIJRAH_MAP, mapBox, mapView } from './hijrah-map';

function distanceToRoute([x, y]: readonly [number, number]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < HIJRAH_MAP.route.length; i++) {
    const [ax, ay] = HIJRAH_MAP.route[i - 1] ?? [0, 0];
    const [bx, by] = HIJRAH_MAP.route[i] ?? [0, 0];
    const vx = bx - ax;
    const vy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
    best = Math.min(best, Math.hypot(x - ax - u * vx, y - ay - u * vy));
  }
  return best;
}

describe('HIJRAH_MAP', () => {
  it('has the board coast, route and places', () => {
    expect(HIJRAH_MAP.coast).toHaveLength(19);
    expect(HIJRAH_MAP.route).toHaveLength(14);
    expect(HIJRAH_MAP.places.mk).toEqual(HIJRAH_MAP.route[0]);
    expect(HIJRAH_MAP.places.md).toEqual(HIJRAH_MAP.route[13]);
    expect(HIJRAH_MAP.len).toBeCloseTo(HIJRAH_MAP.cum.at(-1) ?? 0);
  });

  it('keeps hatch marks at least 22 from the route', () => {
    expect(HIJRAH_MAP.marks.length).toBeGreaterThan(0);
    for (const m of HIJRAH_MAP.marks) expect(distanceToRoute([m[0], m[1]])).toBeGreaterThanOrEqual(22);
  });
});

describe('mapBox', () => {
  it('sizes the card from the stage height on desktop', () => {
    const box = mapBox(1440, 700, false);
    expect(box.cardW).toBe(Math.round(box.svgH * 0.64));
    expect(box.svgH).toBeGreaterThanOrEqual(300);
    expect(box.dir).toBe('row');
    expect(box.scroll).toBe(false);
  });

  it('gives a long passage a wider panel that still fits beside the map', () => {
    const box = mapBox(1440, 700, false, true);
    expect(box.panelW).toBeGreaterThan(mapBox(1440, 700, false).panelW);
    expect(box.cardW + box.panelW + box.gap + 2 * 40).toBeLessThanOrEqual(1440);
  });

  it('fills the width on a narrow screen', () => {
    const box = mapBox(390, 600, true);
    expect(box.cardW).toBe(390 - 32);
    expect(box.svgH).toBeGreaterThanOrEqual(220);
    expect(box.dir).toBe('column');
    expect(box.panelW).toBe(390 - 32);
  });

  it('caps a long narrow map at 30% of stage height while keeping the 220 px floor', () => {
    expect(mapBox(390, 800, true, true).svgH).toBe(240);
    expect(mapBox(390, 800, true, false).svgH).toBe(340);
    expect(mapBox(390, 600, true, true).svgH).toBe(220);
  });

  it('keeps the row only while the panel beside the card gets 360 px', () => {
    const box = mapBox(1440, 900, false);
    expect(box.dir).toBe('row');
    expect(box.panelW).toBeGreaterThanOrEqual(360);
    expect(box.cardW + box.panelW + box.gap + 2 * 40).toBeLessThanOrEqual(1440);
  });

  it.each([
    [768, 1024],
    [744, 1133],
  ])('stacks the card above a full-width panel at %i wide', (width, height) => {
    const box = mapBox(width, height - 120, false);
    expect(box.dir).toBe('column');
    expect(box.scroll).toBe(true);
    expect(box.cardW).toBe(width - 2 * 28);
    expect(box.panelW).toBe(box.cardW);
  });
});

describe('mapView', () => {
  const box = mapBox(1440, 700, false);

  it('hides the route before the draw starts and completes it at the last stop', () => {
    expect(mapView(box, 0, -1).dashOffset).toBeCloseTo(HIJRAH_MAP.len);
    expect(mapView(box, 3, 3).dashOffset).toBeCloseTo(0);
  });

  it('puts the glow on the stop', () => {
    expect(mapView(box, 2, 2).glow).toEqual(HIJRAH_MAP.route[11]);
  });

  it('fits the viewBox to the card', () => {
    const [, , w, h] = mapView(box, 0, 0).viewBox.split(' ').map(Number);
    expect((w ?? 0) / (h ?? 1)).toBeCloseTo(box.cardW / box.svgH, 1);
  });

  it('keeps the Cave Thawr label baseline above the bottom frame and away from Makkah when near the bottom', () => {
    for (const candidate of [box, mapBox(390, 800, true, true)]) {
      const view = mapView(candidate, 1, 1);
      const frameBottom = view.frame.y + view.frame.h;
      expect(view.labels.th.y).toBeLessThan(frameBottom);
      expect(view.labels.th.x).toBeLessThan(view.labels.mk.x);
      expect(view.labels.th.y).toBeGreaterThan(view.labels.mk.y);
    }
  });
});
