import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExploreGrid, type ResolvedExploreCard } from '@/components/explore/ExploreGrid';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy } from '@/lib/content/copy';
import { getExplore } from '@/lib/content/explore';
import { getImage } from '@/lib/content/images';
import { getSite } from '@/lib/content/site';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /explore rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Our own content only, no QF call: kept as one cached entry like the other hidden routes.
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('nav.explore'),
  description: copy('explore.heroLead'),
  path: HIDDEN_PAGES.explore,
});

export default async function ExplorePage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const explore = getExplore();
  const site = getSite();
  const cards: ResolvedExploreCard[] = explore.cards
    .filter((card) => card.grid !== false)
    .map((card) => ({
      ...card,
      imageEntry: getImage(card.image),
    }));
  const breadcrumb = breadcrumbJsonLd(site.url, [
    { name: copy('seo.breadcrumbHome'), path: '/' },
    { name: copy('nav.explore'), path: HIDDEN_PAGES.explore },
  ]);

  return (
    <div className={styles.page}>
      <JsonLd data={breadcrumb} />
      <PaintedHero imageKey={explore.hero} size="feelings" priority>
        <div className={styles.head}>
          <p className={styles.eyebrow}>{copy('explore.eyebrow')}</p>
          <h1 className={styles.title}>{copy('explore.heroTitle')}</h1>
          <p className={styles.lead}>{copy('explore.heroLead')}</p>
        </div>
      </PaintedHero>
      <ExploreGrid cards={cards} gridAria={copy('explore.gridAria')} />
    </div>
  );
}
