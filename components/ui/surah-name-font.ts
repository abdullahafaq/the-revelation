import { Aref_Ruqaa } from 'next/font/google';

// Surah names use Aref Ruqaa's 400 weight (D-030), loaded by the reader, the Quran index, Today, the Journey and Feelings. Declared here, not
// in app/fonts.ts, so other pages never get a second Aref Ruqaa face: the logo's 700 stays the only
// one there (a second face changed how axe reads the logo's اقرأ on the landing page).
export const surahNameFont = Aref_Ruqaa({
  subsets: ['arabic'],
  weight: '400',
  display: 'swap',
  preload: false,
  variable: '--font-aref-ruqaa-names',
});
