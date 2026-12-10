import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JourneyPage } from '@/components/journey/JourneyPage';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, copyGroup } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { loadJourney } from '@/lib/journey/load-journey';
import type { JourneyCopy } from '@/lib/journey/types';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';

// Reached only through the /journey rewrite; proxy.ts 404s this path when asked for directly (D-037).
// Surah names come from QF, which may be kept a week at most: re-render every 6 days (D-023).
// Never reads searchParams: /journey and /journey?order=mushaf are one cached entry.
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /journey after a deploy (D-034, D-037).
export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('journey.metaTitle'),
  description: copy('journey.metaDescription'),
  path: HIDDEN_PAGES.journey,
});

// Strings travel to the client once, as templates; the client never imports lib/content.
const journeyCopy: JourneyCopy = { journey: copyGroup('journey'), common: copyGroup('common') };

export default async function Journey({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadJourney();
  const site = getSite();
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(site.url, [
          { name: copy('seo.breadcrumbHome'), path: '/' },
          { name: copy('nav.journey'), path: HIDDEN_PAGES.journey },
        ])}
      />
      <JourneyPage data={data} t={journeyCopy} />
    </>
  );
}
