/** Horizontal shift in px that keeps a centred word tooltip inside the viewport. */
export function tipShift(centre: number, tipWidth: number, viewportWidth: number, margin = 8): number {
  const half = tipWidth / 2;
  const minCentre = margin + half;
  const maxCentre = viewportWidth - margin - half;
  if (minCentre > maxCentre) return viewportWidth / 2 - centre;
  const clamped = Math.max(minCentre, Math.min(maxCentre, centre));
  return clamped - centre;
}
