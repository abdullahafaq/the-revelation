import type { RoadLayout, Sign } from './layout-types.ts';
import { groupAt, type Hint, hintFor } from './progress.ts';
import { paintingFrom, paintingGroups } from './scenes.ts';

// The board's fades at the view's edges: over 54 px at the left, 70 px at the right.
const FADE_LEFT_PAD = 6;
const FADE_LEFT = 54;
const FADE_RIGHT_PAD = 8;
const FADE_RIGHT = 70;
// The up-next card shows while the current stop is between these on screen (board `upMin`, `upVis`).
const UP_MIN_SHARE = 0.5;
const UP_MIN_MAX = 650;
const UP_RIGHT = 170;

const unit = (v: number) => Math.max(0, Math.min(1, v));

/** How visible something spanning [left, right] on screen is near the view's edges, 0–1. */
export function edgeFade(left: number, right: number, viewW: number): number {
  return unit((left - FADE_LEFT_PAD) / FADE_LEFT) * unit((viewW - FADE_RIGHT_PAD - right) / FADE_RIGHT);
}

/** A signpost's horizontal reach along the road: its board plus 6 px either side. */
export function signReach(sign: Sign): [number, number] {
  const bx = sign.center ? 2.2 - sign.width / 2 : -8;
  return [sign.x + bx - 6, sign.x + bx + sign.width + 6];
}

/** What the chrome shows for a road position; it changes far less often than the road moves. */
export interface RoadView {
  /** The chapter at the middle of the view. */
  group: number;
  /** The chapter where the road is heading, whose painting shows. */
  scene: number;
  /** Chapters whose paintings may be requested, judged where the road is heading. */
  paint: number[];
  hint: Hint | null;
  /** The current stop sits in the middle of the view, so its card may show (board `upVis`). */
  upNext: boolean;
}

/** A chapter picked from the panel and the scroll its glide lands at (`groupStartX`). */
export interface ChapterPick {
  group: number;
  at: number;
}

// The glide's last frame lands within a rounding error of its end, not always exactly on it.
const PICK_SLACK = 0.5;

/** Whether a pick still holds: the road is heading where the pick sent it. */
export function pickHolds(pick: ChapterPick | null, aim: number): pick is ChapterPick {
  return !!pick && Math.abs(aim - pick.at) <= PICK_SLACK;
}

/**
 * The chapter for a desktop scroll position. Mostly the one at the middle of the view, but a short
 * first or last chapter never reaches the middle when the road is pinned at its start or end, so
 * there the first or the last chapter is named.
 */
export function deskGroupAt(layout: RoadLayout, x: number): number {
  if (x <= 0) return 0;
  if (x >= layout.maxX) return Math.max(0, layout.groups.length - 1);
  return groupAt(x + layout.viewW / 2, layout);
}

/**
 * The chrome for the road at `x` heading to `aim` (the same unless a glide is under way). A chapter
 * picked from the panel stays the one shown, scene included, for as long as the road is heading to
 * where that pick sent it: any move of the reader's sends it somewhere else and lets it go.
 */
export function roadView(
  layout: RoadLayout,
  x: number,
  aim: number,
  pick: ChapterPick | null = null,
): RoadView {
  const held = pickHolds(pick, aim) ? pick.group : null;
  const group = held ?? deskGroupAt(layout, x);
  const scene = held ?? deskGroupAt(layout, aim);
  const cur = layout.stops[layout.currentIndex];
  const vx = cur ? cur.x - x : -1;
  return {
    group,
    scene,
    paint: paintingFrom(scene, layout.groups.length),
    hint: hintFor({ layout, x, groupIndex: group }),
    upNext: !!cur && vx > Math.min(layout.viewW * UP_MIN_SHARE, UP_MIN_MAX) && vx < layout.viewW - UP_RIGHT,
  };
}

/**
 * The chrome for the road down the page, scrolled to `top` within the road's track and heading to
 * `aim` (the arrival's or a chapter's smooth scroll): the chapter at the middle of the screen, and
 * the scene and paintings where the page is heading. Mobile has no hint and no up-next card.
 */
export function mobileRoadView(layout: RoadLayout, top: number, aim: number, viewH: number): RoadView {
  const middle = viewH / 2;
  return {
    group: groupAt(top + middle, layout),
    scene: groupAt(aim + middle, layout),
    paint: paintingGroups({ groups: layout.groups, viewW: viewH }, aim),
    hint: null,
    upNext: false,
  };
}

const sameHint = (a: Hint | null, b: Hint | null) =>
  a === b ||
  (a?.kind === 'more' && b?.kind === 'more' && a.count === b.count) ||
  (a?.kind === 'next' && b?.kind === 'next' && a.group === b.group);

export function sameView(a: RoadView, b: RoadView): boolean {
  return (
    a.group === b.group &&
    a.scene === b.scene &&
    a.upNext === b.upNext &&
    sameHint(a.hint, b.hint) &&
    a.paint.length === b.paint.length &&
    a.paint.every((g, i) => g === b.paint[i])
  );
}
