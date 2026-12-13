import type { Metadata } from 'next';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { ReciteCards } from '@/components/recite/ReciteCards';
import { ReciteClient } from '@/components/recite/ReciteClient';
import { ReciteHero } from '@/components/recite/ReciteHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, copyGroup } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { loadReciteData, RECITE_SCENE } from '@/lib/recite/load-recite-data';
import { breadcrumbJsonLd, webAppJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata, parseKeywords } from '@/lib/seo/metadata';

// QF text (the ayahs shown while the listener downloads) may be kept a week at most (D-023), so this is not
// baked into the build.
export const dynamic = 'force-dynamic';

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

export default async function RecitePage() {
  const data = await loadReciteData();
  return (
    <>
      <JsonLd data={structuredData()} />
      <ReciteClient
        data={data}
        displayCopy={{ surah: copyGroup('surah'), close: copy('common.close') }}
        hero={
          <PaintedHero imageKey={RECITE_SCENE} size="recite" pad="short" soft priority>
            <ReciteHero />
          </PaintedHero>
        }
        cards={<ReciteCards data={data} />}
      />
    </>
  );
}
