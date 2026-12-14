import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FeelingHero } from '@/components/feelings/FeelingHero';
import { FeelingReading } from '@/components/feelings/FeelingReading';
import { FeelingSession } from '@/components/feelings/FeelingSession';
import { FeelingsNote } from '@/components/feelings/FeelingsNote';
import { JsonLd } from '@/components/seo/JsonLd';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { copy, copyGroup } from '@/lib/content/copy';
import { buildReportHref, getSite } from '@/lib/content/site';
import { loadFeeling } from '@/lib/feelings/load-feeling';
import type { FeelingsCopy } from '@/lib/feelings/types';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import { fill } from '@/lib/text/template';

// Built from QF ayahs, which may be kept a week at most: re-render every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

// Nothing is built at deploy: the build has no QF keys (CI), and `pnpm warm` fills the cache for
// every feeling right after each deploy (D-034). proxy.ts 404s a slug that isn't listed.
export function generateStaticParams(): { slug: string }[] {
  return [];
}

async function feelingFrom(params: Props['params']) {
  const view = await loadFeeling((await params).slug);
  if (!view) notFound();
  return view;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await feelingFrom(params);
  const feeling = view.label.toLowerCase();
  return pageMetadata({
    title: fill(copy('feelings.whenYouFeelHeading'), { feeling }),
    description: fill(copy('seo.feelingDescription'), { feeling }),
    path: `/feelings/${view.slug}`,
  });
}

// The page's strings travel to the client once, as templates; the client never imports lib/content.
const feelingsCopy: FeelingsCopy = {
  feelings: copyGroup('feelings'),
  surah: { playerError: copy('surah.playerError') },
  story: { playAria: copy('story.playAria') },
};

export default async function FeelingPage({ params }: Props) {
  const view = await feelingFrom(params);
  const site = getSite();
  return (
    <FeelingSession view={view} t={feelingsCopy} reciterId={site.quran.defaultReciterId}>
      <JsonLd
        data={breadcrumbJsonLd(site.url, [
          { name: copy('seo.breadcrumbHome'), path: '/' },
          { name: copy('nav.feelings'), path: HIDDEN_PAGES.feelings },
          { name: view.label, path: `/feelings/${view.slug}` },
        ])}
      />
      <div className={surahNameFont.variable}>
        <FeelingHero
          imageKey={site.heroes.feelings}
          label={view.label}
          arabic={view.arabic}
          copy={{ back: copy('feelings.allFeelingsLink'), heading: copy('feelings.whenYouFeelHeading') }}
        />
        <FeelingReading duaLink={view.duaLink}>
          <FeelingsNote
            text={copy('feelings.safetyNote')}
            reportLabel={copy('feelings.reportErrorLink')}
            reportHref={buildReportHref({ context: view.label, path: `/feelings/${view.slug}` })}
          />
        </FeelingReading>
      </div>
    </FeelingSession>
  );
}
