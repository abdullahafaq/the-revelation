/** The boards' seeded noise (rvRnd): the same stars on every render, server and client. */
export function seeded(n: number, k: number): number {
  const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export interface Star {
  /** Percent of the sky's width. */
  x: number;
  /** Percent of the sky's height; squared towards the top, as in the board. */
  y: number;
  size: number;
  glow: number;
  /** Twinkle length in seconds. */
  duration: number;
  /** Negative, so stars are mid-twinkle from the first frame. */
  delay: number;
}

const round = (value: number, places: number) => Number(value.toFixed(places));

/** The landing page's star field (Landing board, mkStars). */
export function makeStars(count: number, seed: number): Star[] {
  return Array.from({ length: count }, (_, i) => {
    const big = seeded(i, seed) >= 0.85;
    return {
      x: round(seeded(i, seed + 1) * 100, 2),
      y: round(seeded(i, seed + 2) ** 1.4 * 92, 2),
      size: big ? 2.2 : 1.4,
      glow: big ? 5 : 2,
      duration: round(3 + seeded(i, seed + 3) * 4, 1),
      delay: round(-seeded(i, seed + 4) * 6, 1),
    };
  });
}
