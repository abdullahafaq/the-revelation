import type { MetadataRoute } from 'next';
import { getFeelingSlugs } from '@/lib/content/feelings';
import { getSite } from '@/lib/content/site';
import { buildSitemapEntries } from '@/lib/seo/sitemap';

// Fixed at build time so every entry carries the build date rather than shifting per request.
const BUILD_DATE = new Date();

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemapEntries({
    siteUrl: getSite().url,
    feelingSlugs: getFeelingSlugs(),
    lastModified: BUILD_DATE,
  });
}
