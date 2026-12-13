import type { MetadataRoute } from 'next';
import { orderPath } from '../journey/order.ts';
import { readerHref } from '../quran/route-params.ts';
import { SURAH_COUNT } from '../quran/verse-key.ts';
import { HIDDEN_PAGES } from '../routes/hidden-pages.ts';

interface SitemapInput {
  siteUrl: string;
  feelingSlugs: readonly string[];
  lastModified: Date;
}

/**
 * Every indexable route of the site. Excludes per-reader and utility routes (`/profile`, `/search`,
 * `/callback`, `/styleguide`, `/welcome`, `/api/*`).
 */
export function buildSitemapEntries({
  siteUrl,
  feelingSlugs,
  lastModified,
}: SitemapInput): MetadataRoute.Sitemap {
  const base = siteUrl.replace(/\/$/, '');
  const entry = (path: string, priority?: number): MetadataRoute.Sitemap[number] => ({
    url: `${base}${path}`,
    lastModified,
    ...(priority === undefined ? {} : { priority }),
  });

  const surahs = Array.from({ length: SURAH_COUNT }, (_, i) => entry(readerHref(i + 1), 0.7));
  const feelings = feelingSlugs.map((slug) => entry(`/feelings/${slug}`, 0.7));

  return [
    entry('/', 1),
    entry(HIDDEN_PAGES.today, 0.9),
    entry(HIDDEN_PAGES.quran, 0.9),
    ...surahs,
    entry(HIDDEN_PAGES.journey, 0.9),
    entry(orderPath(HIDDEN_PAGES.journey, 'juz'), 0.8),
    entry(HIDDEN_PAGES.explore, 0.8),
    entry(HIDDEN_PAGES.ambient, 0.8),
    entry(HIDDEN_PAGES.story, 0.8),
    entry(HIDDEN_PAGES.feelings, 0.8),
    ...feelings,
    entry(HIDDEN_PAGES.duas, 0.8),
    entry(HIDDEN_PAGES['they-ask'], 0.8),
    entry(HIDDEN_PAGES.across, 0.8),
    entry(HIDDEN_PAGES.questions, 0.8),
    entry('/recite', 0.8),
    entry('/recite/practise', 0.7),
    entry('/recite/mushaf', 0.7),
    entry('/features', 0.6),
    entry('/sources', 0.5),
    entry('/privacy', 0.4),
  ];
}
