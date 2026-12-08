/** Clamps a progress value into 0..1; NaN counts as no progress. */
export function clampUnit(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function ringCircumference(radius: number): number {
  return 2 * Math.PI * radius;
}

/** stroke-dashoffset that leaves `value` (0..1) of the ring drawn. */
export function ringDashOffset(value: number, radius: number): number {
  return ringCircumference(radius) * (1 - clampUnit(value));
}

/** Whole percent for aria-valuenow. */
export function toPercent(value: number): number {
  return Math.round(clampUnit(value) * 100);
}
