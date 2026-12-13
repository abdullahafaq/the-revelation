import type { Metadata } from 'next';
import { MushafClient } from '@/components/recite/MushafClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy } from '@/lib/content/copy';
import { getShortcuts } from '@/lib/content/shortcuts';
import { getSite } from '@/lib/content/site';
import { loadMushafData } from '@/lib/recite/load-mushaf-data';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { pageOfAyah } from '@/lib/recite/page-of-ayah';
import { parsePageParam } from '@/lib/recite/range';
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
  const initialPage = parsePageParam(params, MUSHAF_PAGES) ?? (await pageOfAyah(params.ayah));

  return (
    <>
      <JsonLd data={structuredData()} />
      <MushafClient data={data} initialPage={initialPage} shortcuts={getShortcuts('mushaf')} />
    </>
  );
}
