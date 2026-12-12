import type { Point } from '@/lib/ui/road';

/** The board's seeded scatter, so the hatching is the same on every render. */
function rvRnd(n: number, k: number): number {
  const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const project = (lat: number, lon: number): Point => [(lon - 37.9) * 183.6, (24.75 - lat) * 199.8];

const COAST: Point[] = (
  [
    [26.5, 36.4],
    [25.4, 37.15],
    [24.75, 37.6],
    [24.4, 37.82],
    [24.09, 38.06],
    [23.85, 38.3],
    [23.6, 38.52],
    [23.3, 38.7],
    [23.1, 38.83],
    [22.8, 39.03],
    [22.55, 39.1],
    [22.3, 39.1],
    [22.0, 39.08],
    [21.75, 39.12],
    [21.5, 39.17],
    [21.25, 39.2],
    [20.95, 39.38],
    [20.4, 39.9],
    [19.6, 40.6],
  ] as const
).map(([lat, lon]) => project(lat, lon));

const ROUTE: Point[] = (
  [
    [21.4225, 39.8262],
    [21.3773, 39.8505],
    [21.4, 39.7],
    [21.62, 39.5],
    [21.92, 39.36],
    [22.25, 39.27],
    [22.6, 39.12],
    [22.95, 39.0],
    [23.3, 38.88],
    [23.65, 38.98],
    [23.95, 39.2],
    [24.2, 39.42],
    [24.4393, 39.6173],
    [24.4672, 39.6111],
  ] as const
).map(([lat, lon]) => project(lat, lon));

const at = (points: readonly Point[], i: number): Point => points[i] ?? [0, 0];
const pathD = (pts: readonly Point[]): string =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

const CUM: number[] = [0];
for (let i = 1; i < ROUTE.length; i++) {
  const [ax, ay] = at(ROUTE, i - 1);
  const [bx, by] = at(ROUTE, i);
  CUM.push((CUM[i - 1] ?? 0) + Math.hypot(bx - ax, by - ay));
}
const LEN = CUM[CUM.length - 1] ?? 0;

function nearRoute([x, y]: readonly [number, number], r: number): boolean {
  for (let q = 1; q < ROUTE.length; q++) {
    const [ax, ay] = at(ROUTE, q - 1);
    const [bx, by] = at(ROUTE, q);
    const vx = bx - ax;
    const vy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
    if (Math.hypot(x - ax - u * vx, y - ay - u * vy) < r) return true;
  }
  return false;
}

/** Ink peaks for the Hijaz range: three bands east of the coast, each [x, y, size]. */
function hatchMarks(): [number, number, number][] {
  const marks: [number, number, number][] = [];
  [70, 112, 154].forEach((dx, b) => {
    for (let j = 1; j < COAST.length - 1; j++) {
      const [ax, ay] = at(COAST, j);
      const [cx, cy] = at(COAST, j + 1);
      const count = Math.max(1, Math.round(Math.hypot(cx - ax, cy - ay) / 40));
      for (let t = 0; t < count; t++) {
        const f = t / count;
        const mx = ax + (cx - ax) * f + dx + (rvRnd(j * 31 + t, 7 + b) - 0.5) * 34;
        const my = ay + (cy - ay) * f + (rvRnd(j * 17 + t, 3 + b) - 0.5) * 26;
        if (rvRnd(j * 7 + t * 3, 19 + b) > 0.18)
          marks.push([mx, my, 0.7 + rvRnd(j * 13 + t * 5, 11 + b) * 0.7]);
      }
    }
  });
  return marks.filter((m) => !nearRoute([m[0], m[1]], 22));
}

function gridPath(): string {
  const lines: string[] = [];
  for (let la = 19; la <= 27; la++)
    lines.push(`M-1400 ${project(la, 38)[1].toFixed(1)} L1400 ${project(la, 38)[1].toFixed(1)}`);
  for (let lo = 34; lo <= 43; lo++)
    lines.push(`M${project(22, lo)[0].toFixed(1)} -900 L${project(22, lo)[0].toFixed(1)} 1700`);
  return lines.join(' ');
}

const seaPath = `M-1400 ${at(COAST, 0)[1].toFixed(1)} ${COAST.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')} L-1400 ${at(COAST, COAST.length - 1)[1].toFixed(1)} Z`;

export const HIJRAH_MAP = {
  coast: COAST,
  coastD: pathD(COAST),
  route: ROUTE,
  routeD: pathD(ROUTE),
  cum: CUM,
  len: LEN,
  ends: [1, 1, 11, 13] as const,
  sea: seaPath,
  grid: gridPath(),
  marks: hatchMarks(),
  places: { mk: at(ROUTE, 0), th: at(ROUTE, 1), qb: at(ROUTE, 12), md: at(ROUTE, 13) },
  seaAt: project(22.45, 38.42),
} as const;

const MAP_REGION = { x: 0, y: -6, w: 440, h: 722 } as const;
const SCALE_BAR_LENGTH = 180;
const MIN_PANEL = 360;
const ROW_GAP = 48;
const PANEL_MAX = 520;
/** A long passage beside the map gets a wider panel, so it needs fewer lines. */
const PANEL_MAX_LONG = 780;

export interface MapBox {
  cardW: number;
  svgH: number;
  panelW: number;
  dir: 'row' | 'column';
  gap: number;
  padT: number;
  padB: number;
  scroll: boolean;
}

export function mapBox(width: number, stageH: number, narrow: boolean, long = false): MapBox {
  const side = narrow ? 16 : width >= 1200 ? 40 : 28;
  const padT = narrow ? 8 : 20;
  const padB = narrow ? 16 : 24;
  const captionH = 42;
  // The card above the panel, as on a phone, whenever the panel beside it would get under 360 px.
  const stacked = (cardW: number, gap: number, cap: number): MapBox => {
    const svgH = Math.round(Math.max(220, Math.min(cardW * 0.95, stageH * cap)));
    return { cardW, svgH, panelW: cardW, dir: 'column', gap, padT, padB, scroll: true };
  };
  if (narrow) return stacked(width - 2 * side, 12, long ? 0.3 : 0.44);
  const svgH = Math.round(Math.max(300, stageH - padT - padB - captionH));
  const cardW = Math.round(svgH * 0.64);
  const room = width - cardW - 2 * side - ROW_GAP;
  if (room < MIN_PANEL) return stacked(width - 2 * side, 24, 0.44);
  const panelW = Math.min(long ? PANEL_MAX_LONG : PANEL_MAX, room);
  return { cardW, svgH, panelW, dir: 'row', gap: ROW_GAP, padT, padB, scroll: false };
}

type Anchor = 'start' | 'end';
interface Label {
  x: number;
  y: number;
  anchor: Anchor;
}

export interface MapView {
  viewBox: string;
  dashArray: number;
  dashOffset: number;
  glow: Point;
  hatch: string;
  /** The coast shifted 7 and 15 board units west: the two shoreline ripples. */
  waves: [string, string];
  /** 1 / sc: multiply the board's stroke widths and font sizes by this. */
  scale: number;
  labels: Record<'mk' | 'md' | 'th' | 'qb', Label>;
  scaleBar: { d: string; lx: number; ly: number };
  north: { d: string; lx: number; ly: number };
  frame: { x: number; y: number; w: number; h: number };
  seaLabel: { x: number; y: number; rotate: number };
}

/** `stop` is the part's map step (0-3); `shown` is the stop the route has been drawn to, -1 before the draw starts. */
export function mapView(box: Pick<MapBox, 'cardW' | 'svgH'>, stop: number, shown: number): MapView {
  const { x: rx, y: ry, w: rw, h: rh } = MAP_REGION;
  const sc = Math.min(box.cardW / rw, box.svgH / rh);
  const vbW = box.cardW / sc;
  const vbH = box.svgH / sc;
  const vbX = rx + rw / 2 - vbW / 2;
  const vbY = ry + rh / 2 - vbH / 2;
  const kk = 1 / sc;
  const { ends, cum, len, route, marks, places } = HIJRAH_MAP;
  const drawn = shown < 0 ? 0 : (cum[ends[shown] ?? 0] ?? 0) / len;

  const hatch = marks
    .filter(([x, y]) => x > vbX && x < vbX + vbW && y > vbY && y < vbY + vbH)
    .map(([x, y, size]) => {
      const u = 6 * kk * size;
      const h = 5 * kk * size;
      return `M${(x - u).toFixed(1)} ${(y + h).toFixed(1)} L${x.toFixed(1)} ${(y - h).toFixed(1)} L${(x + u).toFixed(1)} ${(y + h).toFixed(1)} M${(x + u * 0.25).toFixed(1)} ${(y - h * 0.3).toFixed(1)} L${(x + u * 0.55).toFixed(1)} ${(y + h).toFixed(1)}`;
    })
    .join(' ');

  const shifted = (dx: number) => pathD(HIJRAH_MAP.coast.map(([x, y]): Point => [x - dx * kk, y]));
  const off = ([x, y]: Point, dx: number, dy: number, anchor: Anchor): Label => ({
    x: x + dx * kk,
    y: y + dy * kk,
    anchor,
  });
  const sbx = vbX + 22 * kk;
  const sby = vbY + vbH - 22 * kk;
  const tick = 5 * kk;
  const nax = vbX + vbW - 26 * kk;
  const nay = vbY + 22 * kk;
  const f = (v: number) => v.toFixed(1);
  const [seaX, seaY] = HIJRAH_MAP.seaAt;
  const half = SCALE_BAR_LENGTH / 2;

  const frame = { x: vbX + 10 * kk, y: vbY + 10 * kk, w: vbW - 20 * kk, h: vbH - 20 * kk };
  const thawrCloseToBottom = (frame.y + frame.h - places.th[1]) * sc < 26;

  return {
    viewBox: `${f(vbX)} ${f(vbY)} ${f(vbW)} ${f(vbH)}`,
    dashArray: len,
    dashOffset: len * (1 - drawn),
    glow: route[ends[stop] ?? 0] ?? [0, 0],
    hatch: hatch || 'M0 0',
    waves: [shifted(7), shifted(15)],
    scale: kk,
    labels: {
      mk: off(places.mk, 10, -8, 'start'),
      md: off(places.md, 10, 5, 'start'),
      th: thawrCloseToBottom ? off(places.th, -14, 4, 'end') : off(places.th, -9, 17, 'end'),
      qb: off(places.qb, -9, 14, 'end'),
    },
    scaleBar: {
      d: `M${f(sbx)} ${f(sby)} L${f(sbx + SCALE_BAR_LENGTH)} ${f(sby)} M${f(sbx)} ${f(sby - tick)} L${f(sbx)} ${f(sby)} M${f(sbx + half)} ${f(sby - tick * 0.6)} L${f(sbx + half)} ${f(sby)} M${f(sbx + SCALE_BAR_LENGTH)} ${f(sby - tick)} L${f(sbx + SCALE_BAR_LENGTH)} ${f(sby)}`,
      lx: sbx,
      ly: sby - 8 * kk,
    },
    north: {
      d: `M${f(nax)} ${f(nay)} L${f(nax + 5 * kk)} ${f(nay + 14 * kk)} L${f(nax)} ${f(nay + 10 * kk)} L${f(nax - 5 * kk)} ${f(nay + 14 * kk)} Z`,
      lx: nax,
      ly: nay + 28 * kk,
    },
    frame,
    seaLabel: { x: seaX, y: seaY, rotate: -72 },
  };
}
