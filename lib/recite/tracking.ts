/**
 * Pure geometry and motion helpers for smooth recitation tracking:
 * - Gliding gold highlight pill (word rect -> container-relative transform + size)
 * - Smooth rAF auto-scroll target (40% viewport anchor + exponential ease)
 */

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PillGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes the container-relative position and size of the gliding highlight pill
 * for a given word bounding box.
 */
export function computePillGeometry(
  wordRect: BoxRect,
  containerRect: BoxRect,
  paddingX = 6,
  paddingY = 2,
): PillGeometry {
  return {
    x: Math.round((wordRect.left - containerRect.left - paddingX) * 10) / 10,
    y: Math.round((wordRect.top - containerRect.top - paddingY) * 10) / 10,
    width: Math.max(0, Math.round((wordRect.width + paddingX * 2) * 10) / 10),
    height: Math.max(0, Math.round((wordRect.height + paddingY * 2) * 10) / 10),
  };
}

/**
 * Computes the target document `scrollY` so the centre of the active line sits at
 * `anchorRatio` (default 40%) of the viewport height, clamped to `[0, maxScroll]`.
 */
export function computeAutoScrollTarget(
  elementTopInDoc: number,
  elementHeight: number,
  viewportHeight: number,
  anchorRatio = 0.4,
  maxScroll = Number.POSITIVE_INFINITY,
): number {
  const elementCenter = elementTopInDoc + elementHeight / 2;
  const raw = elementCenter - viewportHeight * anchorRatio;
  if (raw <= 0) return 0;
  if (raw >= maxScroll) return Math.max(0, maxScroll);
  return Math.round(raw);
}

/**
 * Advances a smooth rAF scroll one frame toward `targetY`. Snaps cleanly when within 0.75 px.
 */
export function stepSmoothScroll(
  currentY: number,
  targetY: number,
  factor = 0.14,
): { nextY: number; done: boolean } {
  const diff = targetY - currentY;
  if (Math.abs(diff) < 0.75) {
    return { nextY: targetY, done: true };
  }
  return { nextY: currentY + diff * factor, done: false };
}
