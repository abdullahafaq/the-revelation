import { Aref_Ruqaa, Fraunces, Inter, Noto_Naskh_Arabic } from 'next/font/google';
import localFont from 'next/font/local';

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

// The logo mark is on every page, so this one is preloaded. 700 is the logo's; 400 is for surah
// names.
export const arefRuqaa = Aref_Ruqaa({
  subsets: ['arabic'],
  weight: ['400', '700'],
  display: 'swap',
  variable: '--font-aref-ruqaa',
});

// Quran Foundation's fonts, bundled under their developer terms (D-029). Quran text pairs with
// QF's `text_qpc_hafs` field.
export const quranHafs = localFont({
  src: './fonts/UthmanicHafs1Ver18.woff2',
  display: 'swap',
  preload: false,
  variable: '--font-uthmanic',
});

// Draws a surah name from its zero-padded number ("068") through ligatures. `block` because
// with `swap` the digits would flash before the name.
export const surahNames = localFont({
  src: './fonts/sura_names.woff2',
  display: 'block',
  preload: false,
  variable: '--font-surah-names',
});
