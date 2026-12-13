import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FeelingsGrid } from '@/components/feelings/FeelingsGrid';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { copy } from '@/lib/content/copy';
import { getFeelings } from '@/lib/content/feelings';
import { buildReportHref, getSite } from '@/lib/content/site';
import { buildFeelingSummaries } from '@/lib/feelings/build-feeling';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /feelings rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Our own content only, no QF call: kept as one cached entry like the other hidden routes (D-046).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('feelings.heroTitle'),
  description: copy('feelings.heroLead'),
  path: HIDDEN_PAGES.feelings,
});

export default async function FeelingsPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const feelings = buildFeelingSummaries(await getFeelings());
  return (
    <div className={`${styles.page} ${surahNameFont.variable}`}>
      <PaintedHero imageKey={getSite().heroes.feelings} size="feelings" fit="words" priority>
        <div className={styles.head}>
          <p className={styles.eyebrow}>{copy('feelings.eyebrow')}</p>
          <h1 className={styles.title}>{copy('feelings.heroTitle')}</h1>
          <p className={styles.lead}>{copy('feelings.heroLead')}</p>
        </div>
      </PaintedHero>
      <FeelingsGrid
        feelings={feelings}
        copy={{
          gridAria: copy('feelings.feelingsAria'),
          note: copy('feelings.safetyNote'),
          reportLabel: copy('feelings.reportErrorLink'),
        }}
        reportHref={buildReportHref({ context: copy('feelings.heroTitle'), path: '/feelings' })}
      />
    </div>
  );
}
