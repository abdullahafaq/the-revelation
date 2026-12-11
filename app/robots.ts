import type { MetadataRoute } from 'next';
import { getSite } from '@/lib/content/site';

export default function robots(): MetadataRoute.Robots {
  const base = getSite().url.replace(/\/$/, '');
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/profile', '/search', '/callback', '/styleguide'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
