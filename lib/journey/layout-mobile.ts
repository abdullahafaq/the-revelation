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

/** A chapter header's usual rendered height, for sizing the road before it has been measured. */
export const ESTIMATED_HEADER = 280;
/** Where the first stop's group starts below the nav, and what follows the last stop (end sign, tail). */
const TOP_OFFSET = 78;
/** The road comes in this far above `top` (its curve overshoots a little higher), straight down beside the first header. */
const START_LEAD = 12;
/**
 * Below the nav's band, the chip's top gap and height (--journey-chip-top, --journey-chip-h) and a
 * little air: the road is fully faded above this, so at rest it never runs under the chip.
 */
const CHIP_CLEAR = 10 + 40 + 8;
/** Over how far the road fades in below the chip, and how far below that its start plate's board sits. */
const START_FADE = 84;
const START_MARK = 26;
/** The plate stands this far right of the road's edge, its post's foot on the road's verge. */
const START_MARK_GAP = 12;
/** The road's tail runs this far past the last stretch and fades out from just past the end sign. */
const TAIL = 170;
const TAIL_FADE_FROM = 76;
const END_SPAN = TAIL + 70;
/** The gap a group adds after its header, and after its last stop. */
const AFTER_HEADER = 70;
const AFTER_GROUP = 10;

/**
 * The road's height before it is laid out, as the layout will come to, minus the nav's reserved
 * band (CSS adds that). The server renders it so the page below the road starts where it will end up.
 */
export function estimateMobileRoadHeight(
  stopCount: number,
  groupCount: number,
  headerEstimate: number,
): number {
  const perGroup = mobileHeaderSpan(headerEstimate) + AFTER_HEADER + AFTER_GROUP;
  return TOP_OFFSET + groupCount * perGroup + stopCount * STOP_STEP + END_SPAN;
}

/** The `--journey-road-box-h-mobile` value for a road of this size: the estimate plus the nav's band. */
export function estimatedRoadBox(stopCount: number, groupCount: number): string {
  const px = estimateMobileRoadHeight(stopCount, groupCount, ESTIMATED_HEADER);
  return `calc(var(--nav-reserve) + ${px}px)`;
}

/** The road down the page (< 768 px): the board's `layout()` mobile branch, past each chapter's header. */
export function mobileLayout(input: MobileLayoutInput): RoadLayout {
  const { width: W, navH, groups: inGroups, stopLabelWidth, mode, current, signWidth } = input;
  const hw = HALF_WIDTH;
  const cx = W / 2 + 6;
  const ampX = Math.min(54, W * 0.13);
  const top = navH + TOP_OFFSET;
  const controls: Point[] = [[HEADER_X, top - START_LEAD]];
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
  controls.push([cx, y + 70], [cx, y + TAIL]);
  const endY = y + TAIL;
  // No taper: the road keeps its width and fades out instead of narrowing to a point.
  const road = roadShape(resample(catmullRom(controls, 16), 8), hw, 0);
  const clear = navH + CHIP_CLEAR;
  const first = inGroups[0];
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
      [0, y + TAIL_FADE_FROM],
      [0, endY],
    ],
    startFade: [
      [0, clear],
      [0, clear + START_FADE],
    ],
    // The revelation road's start is a year (610); the juz road's is a surah, which its header names.
    ...(first && mode === 'rev'
      ? { startMark: { x: HEADER_X + hw + START_MARK_GAP, y: clear + START_MARK, year: first.signYear } }
      : {}),
    ...litRoad(road, stops, current),
  };
}
