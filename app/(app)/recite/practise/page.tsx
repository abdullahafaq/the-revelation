import type { Metadata } from 'next';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { PractiseClient } from '@/components/practise/PractiseClient';
import { PractiseHero } from '@/components/practise/PractiseHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, copyGroup } from '@/lib/content/copy';
import { getPractiseContent } from '@/lib/content/practise';
import { getSite } from '@/lib/content/site';
import { loadPractiseData } from '@/lib/recite/load-practise-data';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { parsePageParam, parsePractiseParams } from '@/lib/recite/range';
import { breadcrumbJsonLd, webAppJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata, parseKeywords } from '@/lib/seo/metadata';

const PATH = '/recite/practise';

export const metadata: Metadata = pageMetadata({
  title: copy('practise.metaTitle'),
  description: copy('practise.metaDescription'),
  path: PATH,
});

function structuredData() {
  const site = getSite();
  return [
    webAppJsonLd({
      siteName: site.name,
      siteUrl: site.url,
      path: PATH,
      name: copy('practise.metaAppName'),
      description: copy('practise.metaDescription'),
      features: parseKeywords(copy('practise.metaFeatures')),
    }),
    breadcrumbJsonLd(site.url, [
      { name: copy('seo.breadcrumbHome'), path: '/' },
      { name: copy('nav.recite'), path: '/recite' },
      { name: copy('nav.practise'), path: PATH },
    ]),
  ];
}

export default async function PractisePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadPractiseData(), searchParams]);
  const counts = new Map(data.surahs.map((s) => [s.number, s.versesCount]));
  const passage = parsePractiseParams(params, (s) => counts.get(s));

  return (
    <>
      <JsonLd data={structuredData()} />
      <PractiseClient
        data={data}
        displayCopy={{ surah: copyGroup('surah'), close: copy('common.close') }}
        initialPassage={passage}
        initialPage={passage ? null : parsePageParam(params, MUSHAF_PAGES)}
        hero={
          <PaintedHero imageKey={getPractiseContent().hero} size="practise" pad="short" priority>
            <PractiseHero />
          </PaintedHero>
        }
      />
    </>
  );
}
