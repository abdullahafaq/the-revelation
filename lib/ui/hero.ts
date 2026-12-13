/** Hero sizes from the boards: [hero height, extra painting below it] at 1440 and at 390. */
const SIZES = {
  short: { desktop: [340, 240], mobile: [300, 200] },
  page: { desktop: [420, 300], mobile: [330, 220] },
  tall: { desktop: [600, 300], mobile: [520, 240] },
  // Comfort board: the feelings grid, and one feeling (a shorter hero, so its card rises sooner).
  feelings: { desktop: [470, 300], mobile: [440, 240] },
  // Discover: on a phone, short enough that the first row's heading and two cards show above the tab bar.
  discover: { desktop: [470, 300], mobile: [264, 200] },
  feeling: { desktop: [430, 300], mobile: [330, 240] },
  // Duas board: one dua's hero is a little shorter than the grid's, which carries the switch.
  dua: { desktop: [430, 300], mobile: [340, 240] },
  // Recite: one hero for the title and the microphone in every state, so nothing moves between them.
  recite: { desktop: [560, 260], mobile: [560, 200] },
  practise: { desktop: [430, 220], mobile: [310, 180] },
} as const;

export type HeroSize = keyof typeof SIZES;

/** Where the painting starts to fade, as a share of the hero's height. */
const FADE_AT = 0.42;
/** Recite's words sit under the microphone, low in the hero, so its painting stays whole down to them. */
const FADE_AT_FOR: Partial<Record<HeroSize, number>> = { recite: 0.82 };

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
  const fadeStart = Math.round(((heroHeight * (FADE_AT_FOR[size] ?? FADE_AT)) / paintHeight) * 1000) / 10;
  return { heroHeight, paintHeight, fadeStart, fadeMid: Math.round(((fadeStart + 100) / 2) * 10) / 10 };
}
