import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AmbientBrowser } from '@/components/ambient-page/AmbientBrowser';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadAmbientPage } from '@/lib/ambient/load-ambient';
import { getAmbientContent } from '@/lib/content/ambient';
import { copy, copyGroup } from '@/lib/content/copy';
import { getShortcuts } from '@/lib/content/shortcuts';
import { getSite } from '@/lib/content/site';
import type { AmbientCopy } from '@/lib/reader/types';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /ambient rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Built from QF names, which may be kept a week at most: re-render every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /ambient right after (D-034, D-036).
export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('ambientPage.metaTitle'),
  description: copy('ambientPage.metaDescription'),
  path: HIDDEN_PAGES.ambient,
});

// The player's strings travel to the client once, as templates; the client never imports lib/content.
const playerCopy: AmbientCopy = {
  surah: copyGroup('surah'),
  common: copyGroup('common'),
  toasts: copyGroup('toasts'),
  ambientShortcuts: getShortcuts('ambient'),
};

export default async function AmbientPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadAmbientPage();
  const breadcrumb = breadcrumbJsonLd(getSite().url, [
    { name: copy('seo.breadcrumbHome'), path: '/' },
    { name: copy('nav.explore'), path: HIDDEN_PAGES.explore },
    { name: copy('ambientPage.metaTitle'), path: HIDDEN_PAGES.ambient },
  ]);
  return (
    <div className={styles.page}>
      <JsonLd data={breadcrumb} />
      <PaintedHero imageKey={getAmbientContent().hero} size="discover" priority>
        <div className={styles.head}>
          <h1 className={styles.title}>{copy('ambientPage.heroTitle')}</h1>
          <p className={styles.lead}>{copy('ambientPage.heroLead')}</p>
        </div>
      </PaintedHero>
      <AmbientBrowser data={data} t={copyGroup('ambientPage')} player={playerCopy} />
    </div>
  );
}
