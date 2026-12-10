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

/** Whether the reader offers this translation id (D-086): the translation route serves no other. */
export function isTranslationOffered(id: number): boolean {
  return site.quran.translations.some((t) => t.id === id);
}

const REPORT_LINK_ID = 'report';

/** Where "Report an error" goes: the footer's report link, or the site itself if it was removed. */
export function getReportHref(): string {
  return site.footerLinks.find((l) => l.id === REPORT_LINK_ID)?.href ?? site.url;
}
