const DISMISS_FRACTION = 0.25;
const FLICK_VELOCITY = 500;

interface SheetDrag {
  /** Vertical distance dragged from rest, positive is down (px). */
  offset: number;
  /** Vertical release velocity, positive is down (px/s). */
  velocity: number;
  /** Height of the sheet (px). */
  height: number;
}

/** A bottom sheet closes when pulled past a quarter of its height or flicked down; upward drags never close it. */
export function shouldDismissSheet({ offset, velocity, height }: SheetDrag): boolean {
  if (offset <= 0) return false;
  if (velocity >= FLICK_VELOCITY) return true;
  return height > 0 && offset >= height * DISMISS_FRACTION;
}
