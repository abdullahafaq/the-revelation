import data from '@/content/site.json';
import { type Site, siteSchema } from './schemas.ts';

const site = siteSchema.parse(data);

export function getSite(): Site {
  return site;
}

/** Whether the reader offers a chapter reciter (D-033 hides ones whose timings aren't theirs). */
export function isReciterShown(id: number): boolean {
  return !site.quran.hiddenReciters.includes(id);
}
