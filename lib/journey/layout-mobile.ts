import { catmullRom, type Point } from '../ui/road.ts';
import { endSignAt, groupSign, litRoad, stopSize } from './layout-shared.ts';
import type {
  LayoutGroup,
  LayoutStop,
  MobileLayoutInput,
  RoadLayout,
  Sign,
  StopLabel,
} from './layout-types.ts';
import { resample, roadShape } from './road-shape.ts';

const HALF_WIDTH = 14;
const STOP_STEP = 112;
/** The road's x where it runs down beside each chapter header. */
const HEADER_X = 26;
/** A chapter's header starts this far below where its stretch of road begins (the board's `g.hy`). */
const HEADER_TOP = 44;
/** The board's header estimate runs this much past the header it renders; kept with measured heights. */
const HEADER_BOTTOM = 16;

/** The `headerHeight` the layout takes for a header block rendered `height` px tall. */
export function mobileHeaderSpan(height: number): number {
  return height + HEADER_TOP + HEADER_BOTTOM;
}

/** The road down the page (< 768 px): the board's `layout()` mobile branch, past each chapter's header. */
export function mobileLayout(input: MobileLayoutInput): RoadLayout {
  const { width: W, navH, groups: inGroups, stopLabelWidth, mode, current, signWidth } = input;
  const hw = HALF_WIDTH;
  const cx = W / 2 + 6;
  const ampX = Math.min(54, W * 0.13);
  const top = navH + 78;
  const controls: Point[] = [[cx, top - 10]];
  const stops: LayoutStop[] = [];
  const groups: LayoutGroup[] = [];
  const signs: Sign[] = [];
  const signX = HEADER_X + hw + 22;
  let y = top;
  inGroups.forEach((g, gi) => {
    const signAt: Point | null = gi > 0 ? [signX, y + 34 + 10] : null;
    groups.push({ id: g.id, items: g.items, from: y - 40, signAt, headerTop: y + HEADER_TOP });
    if (signAt) signs.push(groupSign(g, signAt[0], signAt[1], false, signWidth));
    controls.push([HEADER_X, y], [HEADER_X, y + g.headerHeight]);
    y += g.headerHeight + 70;
    for (const id of g.items) {
      const k = stops.length;
      const x = cx + ampX * Math.sin((k * 2 * Math.PI) / 5.2 + 0.5);
      stops.push({ id, group: gi, index: k, x, y, size: stopSize(id, current, false) });
      controls.push([x, y]);
      y += STOP_STEP;
    }
    y += 10;
  });
  controls.push([cx, y + 70], [cx, y + 230]);
  const endY = y + 230;
  const road = roadShape(resample(catmullRom(controls, 16), 8), hw, 130);
  const endSign: Point = [cx + hw + 22, y + 66];
  signs.push(endSignAt(input.endSign, mode, endSign[0], endSign[1], false, signWidth));

  /* labels alternate left and right, switch to the roomier side when they don't fit, and never overflow */
  const labels = stops.map((s, i): StopLabel => {
    const w = stopLabelWidth(s.id);
    const roomL = s.x - s.size / 2 - 22;
    const roomR = W - 10 - (s.x + s.size / 2 + 12);
    let left = i % 2 === 0;
    if (left && w > roomL && roomR > roomL) left = false;
    else if (!left && w > roomR && roomL > roomR) left = true;
    return { side: left ? 'left' : 'right', offset: 0, width: Math.min(w, left ? roomL : roomR) };
  });

  return {
    desk: false,
    mode,
    stops,
    labels,
    groups,
    signs,
    stones: 'M0 0',
    road,
    trackW: W,
    trackH: Math.round(endY + 70),
    viewW: W,
    maxX: 0,
    focusX: 0,
    stopStep: STOP_STEP,
    endSign,
    endFade: [
      [0, endY - 130],
      [0, endY],
    ],
    ...litRoad(road, stops, current),
  };
}
