import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { QuranIndex } from '@/components/quran/QuranIndex';
import { copy, copyGroup } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import type { QuranIndexCopy } from '@/lib/quran/index-types';
import { ORDERS_EXPLAINER_HREF } from '@/lib/quran/links';
import { loadQuranIndex } from '@/lib/quran/load-index';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /quran rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Built from QF names, which may be kept a week at most: re-render every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /quran right after (D-034, D-036).
export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('quran.heroTitle'),
  description: copy('quran.metaDescription'),
  path: HIDDEN_PAGES.quran,
});

// The index's strings travel to the client once, as templates; the client never imports lib/content.
const indexCopy: QuranIndexCopy = {
  quran: copyGroup('quran'),
  empty: copyGroup('empty'),
};

export default async function QuranIndexPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadQuranIndex();
  return (
    <div className={styles.page}>
      <PaintedHero imageKey={getSite().heroes.quran} priority>
        <p className={styles.eyebrow}>{copy('quran.heroEyebrow')}</p>
        <h1 className={styles.title}>{copy('quran.heroTitle')}</h1>
      </PaintedHero>
      <QuranIndex data={data} t={indexCopy} ordersHref={ORDERS_EXPLAINER_HREF} />
    </div>
  );
}
