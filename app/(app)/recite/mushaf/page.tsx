import type { Metadata } from 'next';
import { MushafClient } from '@/components/recite/MushafClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy } from '@/lib/content/copy';
import { getShortcuts } from '@/lib/content/shortcuts';
import { getSite } from '@/lib/content/site';
import { parseRouteInt } from '@/lib/quran/route-params';
import { loadMushafData } from '@/lib/recite/load-mushaf-data';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { breadcrumbJsonLd, webAppJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata, parseKeywords } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('recite.mushafMetaTitle'),
  description: copy('recite.mushafMetaDescription'),
  path: '/recite/mushaf',
});

function structuredData() {
  const site = getSite();
  return [
    webAppJsonLd({
      siteName: site.name,
      siteUrl: site.url,
      path: '/recite/mushaf',
      name: copy('recite.mushafMetaAppName'),
      description: copy('recite.mushafMetaDescription'),
      features: parseKeywords(copy('recite.mushafMetaFeatures')),
    }),
    breadcrumbJsonLd(site.url, [
      { name: copy('seo.breadcrumbHome'), path: '/' },
      { name: copy('nav.recite'), path: '/recite' },
      { name: copy('recite.mushafMetaTitle'), path: '/recite/mushaf' },
    ]),
  ];
}

export default async function MushafPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadMushafData(), searchParams]);
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const initialPage = rawPage ? parseRouteInt(rawPage, 1, MUSHAF_PAGES) : null;

  return (
    <>
      <JsonLd data={structuredData()} />
      <MushafClient data={data} initialPage={initialPage} shortcuts={getShortcuts('mushaf')} />
    </>
  );
}
