import 'server-only';
import { getSite } from '../content/site.ts';
import { getVerse } from '../qf/content.ts';
import type { Reciter } from '../qf/types.ts';
import { getShownReciters } from '../reader/load-reciters.ts';

/** The Arabic size sample is the bismillah, QF's text of 1:1, never typed by us. */
const SAMPLE_KEY = '1:1';

export interface SettingsData {
  reciters: Reciter[];
  defaultReciterId: number;
  /** The Arabic shown at the chosen size. */
  arabicSample: string;
}

/** What Settings needs from QF, read when the page renders; a QfError is left to throw, as the Overview's does. */
export async function loadSettingsData(): Promise<SettingsData> {
  const [reciters, sample] = await Promise.all([getShownReciters(), getVerse(SAMPLE_KEY)]);
  return { reciters, defaultReciterId: getSite().quran.defaultReciterId, arabicSample: sample.text };
}
