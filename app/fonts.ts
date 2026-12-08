import { Aref_Ruqaa, Fraunces, Inter, Noto_Naskh_Arabic } from 'next/font/google';

// Self-hosted at build time by next/font. The Arabic faces aren't preloaded: only
// pages that show Arabic pay for them.
export const fraunces = Fraunces({
  subsets: ['latin'],
  axes: ['opsz'],
  display: 'swap',
  variable: '--font-fraunces',
});

export const inter = Inter({
  subsets: ['latin'],
  axes: ['opsz'],
  display: 'swap',
  variable: '--font-inter',
});

export const notoNaskh = Noto_Naskh_Arabic({
  subsets: ['arabic'],
  weight: ['400', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-naskh',
});

// Surah-name labels and the logo mark only (docs/DESIGN.md §8).
export const arefRuqaa = Aref_Ruqaa({
  subsets: ['arabic'],
  weight: ['400', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-aref-ruqaa',
});
