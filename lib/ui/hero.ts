/** Hero sizes from the boards: [hero height, extra painting below it] at 1440 and at 390. */
const SIZES = {
  short: { desktop: [340, 240], mobile: [300, 200] },
  page: { desktop: [420, 300], mobile: [330, 220] },
  tall: { desktop: [500, 290], mobile: [410, 230] },
  // Comfort board: the feelings grid, and one feeling (a shorter hero, so its card rises sooner).
  feelings: { desktop: [410, 280], mobile: [350, 230] },
  // Discover: fades early, so the first row's heading reads on it.
  explore: { desktop: [340, 230], mobile: [264, 180] },
  // Ambient: on a phone, short enough that its first cards show above the tab bar.
  discover: { desktop: [470, 300], mobile: [264, 200] },
  feeling: { desktop: [430, 300], mobile: [330, 240] },
  // Duas board: one dua's hero is a little shorter than the grid's, which carries the switch.
  dua: { desktop: [430, 300], mobile: [340, 240] },
  // Recite: as short as its words and the microphone, so both doors below it show on a laptop.
  recite: { desktop: [380, 340], mobile: [380, 300] },
  // Practise: as short as its words, so the cards rise onto the painting (and the end page's card higher still).
  practise: { desktop: [150, 280], mobile: [92, 268] },
} as const;

export type HeroSize = keyof typeof SIZES;

/** Where the painting starts to fade, as a share of the hero's height. */
const FADE_AT = 0.42;
/** The same as a share of the whole painting, for a hero far shorter than its painting. */
const FADE_AT_PAINT: Partial<Record<HeroSize, number>> = { practise: 0.48, recite: 0.56 };

export interface HeroGeometry {
  heroHeight: number;
  paintHeight: number;
  /** Where the painting starts to fade, as a % of its height (pS in the boards). */
  fadeStart: number;
  /** The fade's midpoint, halfway from fadeStart to the bottom (pM). */
  fadeMid: number;
}

/** The painted hero's mask maths (QuranIndex board). */
export function heroGeometry(size: HeroSize, viewport: 'desktop' | 'mobile'): HeroGeometry {
  const [heroHeight, extra] = SIZES[size][viewport];
  const paintHeight = heroHeight + extra;
  const fadeShare = FADE_AT_PAINT[size] ?? (heroHeight * FADE_AT) / paintHeight;
  const fadeStart = Math.round(fadeShare * 1000) / 10;
  return { heroHeight, paintHeight, fadeStart, fadeMid: Math.round(((fadeStart + 100) / 2) * 10) / 10 };
}
