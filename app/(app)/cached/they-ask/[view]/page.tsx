import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { TheyAskList } from '@/components/they-ask/TheyAskList';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { copy, copyGroup } from '@/lib/content/copy';
import { buildReportHref, getSite } from '@/lib/content/site';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import { loadTheyAsk } from '@/lib/they-ask/load-they-ask';
import type { TheyAskCopy } from '@/lib/they-ask/types';
import styles from './page.module.css';

// Reached only through the /they-ask rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Built from QF ayahs, which may be kept a week at most: one cached entry, re-rendered every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('theyAsk.metaTitle'),
  description: copy('theyAsk.metaDescription'),
  path: HIDDEN_PAGES['they-ask'],
});

const theyAskCopy: TheyAskCopy = {
  theyAsk: copyGroup('theyAsk'),
  surah: { playerError: copy('surah.playerError') },
  story: { playAria: copy('story.playAria') },
  defaultTranslationName: copy('footer.defaultTranslation'),
};

export default async function TheyAskPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadTheyAsk();
  const site = getSite();
  const breadcrumb = breadcrumbJsonLd(site.url, [
    { name: copy('seo.breadcrumbHome'), path: '/' },
    { name: copy('nav.explore'), path: HIDDEN_PAGES.explore },
    { name: copy('theyAsk.metaTitle'), path: HIDDEN_PAGES['they-ask'] },
  ]);

  return (
    <div className={`${styles.page} ${surahNameFont.variable}`}>
      <JsonLd data={breadcrumb} />
      <PaintedHero imageKey={site.heroes.theyAsk} size="feelings" fit="words" priority>
        <div className={styles.head}>
          <p className={styles.arabic} lang="ar" dir="rtl">
            {copy('theyAsk.heroArabic')}
          </p>
          <h1 className={styles.title}>{copy('theyAsk.heroTitle')}</h1>
          <p className={styles.lead}>{copy('theyAsk.heroLead')}</p>
        </div>
      </PaintedHero>
      <TheyAskList
        data={data}
        t={theyAskCopy}
        defaultReciterId={site.quran.defaultReciterId}
        defaultTranslationId={site.quran.translationId}
        translations={site.quran.translations}
        reportHref={buildReportHref({ context: copy('theyAsk.metaTitle'), path: HIDDEN_PAGES['they-ask'] })}
      />
    </div>
  );
}
