/** About 15 seconds an ayah (the boards' rvMinutes); never under a minute. */
export function readingMinutes(ayahs: number): number {
  return Math.max(1, Math.round(ayahs * 0.25));
}
