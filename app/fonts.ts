import { Aref_Ruqaa, Fraunces, Inter, Noto_Naskh_Arabic } from 'next/font/google';

// Self-hosted at build time by next/font. Naskh isn't preloaded: only pages that show
// Arabic text pay for it.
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

// The logo mark is on every page, so this one is preloaded. Only the logo's weight for now;
// surah names add 400 in M3 (docs/DESIGN.md §8).
export const arefRuqaa = Aref_Ruqaa({
  subsets: ['arabic'],
  weight: '700',
  display: 'swap',
  variable: '--font-aref-ruqaa',
});
