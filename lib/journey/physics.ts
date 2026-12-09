const LINE_PX = 36;
const FRAME_MS = 1000 / 60;
// The board closes 16% of the gap per 16.7 ms frame; this keeps that feel at any refresh rate.
const FOLLOW_PER_FRAME = 0.16;
const FOLLOW_SNAP_PX = 0.4;
const VELOCITY_WINDOW_MS = 100;
const FLING_MIN_PX_PER_MS = 0.1;

export function normalizeWheel(
  e: { deltaX: number; deltaY: number; deltaMode: number },
  viewW: number,
): number {
  const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (e.deltaMode === 1) return dx * LINE_PX;
  if (e.deltaMode === 2) return dx * viewW;
  return dx;
}

export function projectMomentum(x: number, velocity: number, decelerationRate = 0.998): number {
  return x + (velocity * decelerationRate) / (1 - decelerationRate);
}

export function rubberBand(overshoot: number, dimension: number, c = 0.55): number {
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

export function followStep(cur: number, target: number, dtMs: number): number {
  const gap = target - cur;
  if (Math.abs(gap) <= FOLLOW_SNAP_PX) return target;
  const keep = (1 - FOLLOW_PER_FRAME) ** (dtMs / FRAME_MS);
  return target - gap * keep;
}

export function glideAt(from: number, to: number, t01: number, long: boolean): number {
  const t = Math.min(1, Math.max(0, t01));
  const e = long ? 1 - (1 - t) ** 3 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  return from + (to - from) * e;
}

export function releaseVelocity(samples: readonly { t: number; x: number }[], now: number): number {
  const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || !last || last.t === first.t) return 0;
  const v = (last.x - first.x) / (last.t - first.t);
  return Math.abs(v) < FLING_MIN_PX_PER_MS ? 0 : v;
}

/**
 * Where a fling is `tMs` after release, slowing at Apple's scroll rate. With `to` from
 * `projectMomentum`, it leaves at the release velocity, so the drag hands over without a seam.
 */
export function coastAt(from: number, to: number, tMs: number, decelerationRate = 0.998): number {
  return to - (to - from) * decelerationRate ** tMs;
}
