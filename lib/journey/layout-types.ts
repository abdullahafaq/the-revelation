import type { Point } from '../ui/road.ts';
import type { RoadShape } from './road-shape.ts';

export type JourneyMode = 'rev' | 'juz';

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A chapter (or a juz group) as the layout receives it: its stops in road order and its signpost text. */
export interface GroupInput {
  id: number;
  items: readonly number[];
  signName: string;
  signYear: string;
}

export interface EndSignInput {
  name: string;
  year: string;
  arabic: boolean;
}

interface LayoutInputBase {
  width: number;
  mode: JourneyMode;
  /** The current stop's id, or null when there is none (no progress yet, or everything read). */
  current: number | null;
  /**
   * The full label width for a stop, measured by the caller with the real font, including any tag
   * the caller shows beside the current stop's name.
   */
  stopLabelWidth: (id: number) => number;
  endSign: EndSignInput;
  /** Measured signpost width; without it the board's estimate from the name's length is used. */
  signWidth?: (name: string) => number;
}

export interface DeskLayoutInput extends LayoutInputBase {
  height: number;
  groups: readonly GroupInput[];
  /** Each stop's place on the 610–632 strip (rev mode); the juz road uses the juz number. */
  years?: (id: number) => number;
}

export interface MobileLayoutInput extends LayoutInputBase {
  navH: number;
  /** Each group's header block height, measured from the rendered header. */
  groups: readonly (GroupInput & { headerHeight: number })[];
}

export interface LayoutGroup {
  id: number;
  items: readonly number[];
  /** Where the group starts along the road's axis (x on desktop, y on mobile): the chapter in view. */
  from: number;
  signAt: Point | null;
  /** Mobile only: the top of the group's header block. */
  headerTop?: number;
}

export interface LayoutStop {
  id: number;
  group: number;
  index: number;
  x: number;
  y: number;
  size: number;
}

export interface StopLabel {
  side: 'above' | 'below' | 'left' | 'right';
  /** Desktop: the label edge nearest the road, relative to the stop's y. Mobile: 0. */
  offset: number;
  width: number;
  box?: Rect;
}

export interface Sign {
  x: number;
  y: number;
  /** Centred on x (desktop) or starting at x (mobile). */
  center: boolean;
  name: string;
  year: string;
  width: number;
  arabic: boolean;
}

/** A soft pool of light along the lit road, behind the lantern. */
export interface Pool {
  x: number;
  y: number;
  radius: number;
  opacity: number;
}

export interface StartMark {
  x: number;
  y: number;
  year: string;
}

export interface RoadLayout {
  desk: boolean;
  /** The road it lays out: a re-layout keeps the reader's place only on the same road. */
  mode: JourneyMode;
  stops: LayoutStop[];
  labels: StopLabel[];
  groups: LayoutGroup[];
  signs: Sign[];
  /** SVG path data for the small stones beside the bends. */
  stones: string;
  road: RoadShape;
  trackW: number;
  trackH: number;
  viewW: number;
  maxX: number;
  /** Desktop: the x in the view where the stop being read sits. Mobile: 0 (the page scrolls). */
  focusX: number;
  stopStep: number;
  endSign: Point;
  endFade: [Point, Point];
  /** Mobile only: the road fades in along this line, clear of the chapter chip (desktop masks in CSS). */
  startFade?: [Point, Point];
  /** Mobile revelation road only: the small plate where the road starts, carrying 610. */
  startMark?: StartMark;
  /** Index into `stops` of the current stop, or -1. */
  currentIndex: number;
  /** Index into `road.points` where the lit road ends: the current stop, else the road's end. */
  litIndex: number;
  litD: string;
  litLength: number;
  pools: Pool[];
  /** Desktop only: each stop's horizontal reach including its label, for edge fading. */
  extents?: [number, number][];
  toStrip?: (x: number) => number;
  fromStrip?: (f: number) => number;
}
