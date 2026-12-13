import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AcrossClient } from '@/components/across/AcrossClient';
import { AcrossSkeleton } from '@/components/across/AcrossSkeleton';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { getAcross } from '@/lib/content/across';
import { copy, copyGroup } from '@/lib/content/copy';
import { getChapters as getJourneyChapters } from '@/lib/content/journey';
import { getSite } from '@/lib/content/site';
import { getSurahStories } from '@/lib/content/surahs';
import { getChapters as getQfChapters } from '@/lib/qf/content';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /across rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('across.metaTitle'),
  description: copy('across.metaDescription'),
  path: HIDDEN_PAGES.across,
});

export default async function AcrossPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();

  const [stories, qfChapters] = await Promise.all([getSurahStories(), getQfChapters()]);
  const across = getAcross();
  const storyByNumber = new Map(stories.map((s) => [s.number, s]));
  const chapters = getJourneyChapters().map((c) => ({ id: c.id, title: c.title, years: c.years }));
  const surahs = qfChapters.map((meta) => ({
    number: meta.number,
    nameSimple: meta.nameSimple,
    nameArabic: meta.nameArabic,
    place: meta.revelationPlace,
    revelationOrder: meta.revelationOrder,
    chapterId: storyByNumber.get(meta.number)?.chapter ?? (meta.revelationPlace === 'makkah' ? 2 : 8),
  }));

  const site = getSite();
  const breadcrumb = breadcrumbJsonLd(site.url, [
    { name: copy('seo.breadcrumbHome'), path: '/' },
    { name: copy('nav.explore'), path: HIDDEN_PAGES.explore },
    { name: copy('across.metaTitle'), path: HIDDEN_PAGES.across },
  ]);

  return (
    <div className={`${styles.page} ${surahNameFont.variable}`}>
      <JsonLd data={breadcrumb} />
      <PaintedHero imageKey={across.hero} size="feelings" shade="deep" fit="words" priority>
        <div className={styles.head}>
          <p className={styles.arabic} lang="ar" dir="rtl">
            {copy('across.heroArabic')}
          </p>
          <h1 className={styles.title}>{copy('across.heroTitle')}</h1>
          <p className={styles.lead}>{copy('across.heroLead')}</p>
        </div>
      </PaintedHero>
      <Suspense fallback={<AcrossSkeleton label={copy('common.loading')} />}>
        <AcrossClient
          t={copyGroup('across')}
          calls={across.calls}
          themes={across.themes}
          openings={across.openings}
          surahs={surahs}
          chapters={chapters}
        />
      </Suspense>
    </div>
  );
}
