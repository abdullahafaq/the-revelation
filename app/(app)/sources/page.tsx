import type { Metadata } from 'next';
import { StaticDoc } from '@/components/static/StaticDoc';
import styles from '@/components/static/StaticDoc.module.css';
import { copy } from '@/lib/content/copy';
import { buildReportHref, getSite } from '@/lib/content/site';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('sources.metaTitle'),
  description: copy('sources.metaDescription'),
  path: '/sources',
});

export default function SourcesPage() {
  const site = getSite();
  const reportHref = buildReportHref({ context: copy('sources.title'), path: '/sources' });

  return (
    <StaticDoc eyebrow={copy('sources.eyebrow')} title={copy('sources.title')} lead={copy('sources.lead')}>
      <section aria-labelledby="sources-quran">
        <h2 id="sources-quran">{copy('sources.quranHeading')}</h2>
        <p>{copy('sources.quranBody')}</p>
        <div className={styles.links}>
          <a href={site.quranFoundationUrl} rel="noopener noreferrer">
            {copy('sources.quranLinkLabel')}
          </a>
        </div>
      </section>

      <section aria-labelledby="sources-order">
        <h2 id="sources-order">{copy('sources.orderHeading')}</h2>
        <p>{copy('sources.orderBody')}</p>
      </section>

      <section aria-labelledby="sources-stories">
        <h2 id="sources-stories">{copy('sources.storiesHeading')}</h2>
        <p>{copy('sources.storiesBody')}</p>
        <p>{copy('sources.theyAskBody')}</p>
        <p>{copy('sources.storiesReviewBody')}</p>
        <div className={styles.links}>
          <a href={reportHref}>{copy('sources.reportLinkLabel')}</a>
        </div>
      </section>

      <section aria-labelledby="sources-recite">
        <h2 id="sources-recite">{copy('sources.reciteHeading')}</h2>
        <p>{copy('sources.reciteBody')}</p>
        <div className={styles.links}>
          <a href="https://tilawa.dev" rel="noopener noreferrer">
            {copy('sources.reciteLinkLabel')}
          </a>
        </div>
      </section>
    </StaticDoc>
  );
}
