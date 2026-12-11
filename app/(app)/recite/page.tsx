import type { Metadata } from 'next';
import { ReciteClient } from '@/components/recite/ReciteClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, copyGroup } from '@/lib/content/copy';
import { getSearchContent } from '@/lib/content/search';
import { getSite } from '@/lib/content/site';
import { loadReciteData } from '@/lib/recite/load-recite-data';
import { parseReciteParams } from '@/lib/recite/range';
import { breadcrumbJsonLd, webAppJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata, parseKeywords } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('recite.metaTitle'),
  description: copy('recite.metaDescription'),
  path: '/recite',
});

function structuredData() {
  const site = getSite();
  return [
    webAppJsonLd({
      siteName: site.name,
      siteUrl: site.url,
      path: '/recite',
      name: copy('recite.metaAppName'),
      description: copy('recite.metaDescription'),
      features: parseKeywords(copy('recite.metaFeatures')),
    }),
    breadcrumbJsonLd(site.url, [
      { name: copy('seo.breadcrumbHome'), path: '/' },
      { name: copy('nav.recite'), path: '/recite' },
    ]),
  ];
}

export default async function RecitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadReciteData(), searchParams]);
  const versesBySurah = new Map(data.surahs.map((s) => [s.number, s.versesCount]));
  const parsed = parseReciteParams(params, (s) => versesBySurah.get(s));

  return (
    <>
      <JsonLd data={structuredData()} />
      <ReciteClient
        data={data}
        displayCopy={{ surah: copyGroup('surah'), close: copy('common.close') }}
        initialMode={parsed.mode}
        initialPassage={parsed.passage}
        surahAliases={getSearchContent().aliases}
      />
    </>
  );
}
