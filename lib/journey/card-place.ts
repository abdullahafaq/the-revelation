import type { Rect, RoadLayout } from './layout-types.ts';

// The card keeps 12 px from the view's edges and sits 12 px above its stop, 10 px clear of labels.
const EDGE = 12;
const LIFT = 12;
const CLEAR = 10;
const LINE_GAP = 4;
// Only stops this close to the card can have a label under it.
const NEAR = 120;
// The header dims when the card comes within 8 px of it (board `hdHide`).
const HEADER_PAD = 8;

/** Where a stop's card goes, in track coordinates: its bottom-left corner and its leader line. */
export interface CardPlace {
  left: number;
  /** The card's bottom edge; it hangs above this. */
  top: number;
  /** The leader line's x inside the card: straight above the stop. */
  lineX: number;
  /** The leader line's length down to the stop. */
  lineH: number;
}

/**
 * The board's popover placement: centred over the stop but kept inside the view at `x`, and lifted
 * clear of every label above the road (and every stop) under it. `width` is the card's width, which
 * lives in the `--journey-card-w` token.
 */
export function cardPlace(layout: RoadLayout, index: number, x: number, width: number): CardPlace {
  const s = layout.stops[index];
  if (!s) return { left: 0, top: 0, lineX: 0, lineH: 0 };
  const left = Math.max(x + EDGE, Math.min(x + layout.viewW - width - EDGE, s.x - width / 2));
  let top = s.y - s.size / 2 - LIFT;
  layout.stops.forEach((other, j) => {
    const label = layout.labels[j];
    const box = label?.box;
    if (!box || other.x + NEAR < left - CLEAR || other.x - NEAR > left + width + CLEAR) return;
    if (box.right > left - CLEAR && box.left < left + width + CLEAR) {
      top = Math.min(top, (label.side === 'above' ? box.top : other.y - other.size / 2) - CLEAR);
    }
  });
  return {
    left,
    top,
    lineX: s.x - left,
    lineH: Math.max(0, s.y - s.size / 2 - LINE_GAP - top),
  };
}

/** Whether the card, on screen, reaches into the chapter header, which then dims. */
export function coversHeader(card: Rect, header: Rect): boolean {
  return card.left < header.right + HEADER_PAD && card.right > header.left && card.top < header.bottom;
}
