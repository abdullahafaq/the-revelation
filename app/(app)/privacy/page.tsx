import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticDoc } from '@/components/static/StaticDoc';
import styles from '@/components/static/StaticDoc.module.css';
import { copy } from '@/lib/content/copy';
import { buildReportHref, getSite } from '@/lib/content/site';
import { profileHref } from '@/lib/profile/tab';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('privacy.metaTitle'),
  description: copy('privacy.metaDescription'),
  path: '/privacy',
});

export default function PrivacyPage() {
  const site = getSite();
  const reportHref = buildReportHref({ context: copy('privacy.title'), path: '/privacy' });

  return (
    <StaticDoc eyebrow={copy('privacy.eyebrow')} title={copy('privacy.title')} lead={copy('privacy.lead')}>
      <section aria-labelledby="privacy-heading">
        <h2 id="privacy-heading">{copy('privacy.privacyHeading')}</h2>

        <h3>{copy('privacy.deviceHeading')}</h3>
        <p>{copy('privacy.deviceBody')}</p>

        <h3>{copy('privacy.accountHeading')}</h3>
        <p>{copy('privacy.accountBody')}</p>

        <h3>{copy('privacy.trackingHeading')}</h3>
        <p>{copy('privacy.trackingBody')}</p>

        <h3>{copy('privacy.deleteHeading')}</h3>
        <p>{copy('privacy.deleteBody')}</p>
        <div className={styles.links}>
          <Link href={profileHref('settings')}>{copy('privacy.settingsLinkLabel')}</Link>
        </div>
      </section>

      <section aria-labelledby="terms-heading">
        <h2 id="terms-heading">{copy('privacy.termsHeading')}</h2>
        <p>{copy('privacy.termsNonCommercial')}</p>
        <p>{copy('privacy.termsQuran')}</p>
        <p>{copy('privacy.termsStories')}</p>
        <p>{copy('privacy.termsAsIs')}</p>
        <div className={styles.links}>
          <Link href="/sources">{copy('privacy.sourcesLinkLabel')}</Link>
          <a href={site.quranFoundationUrl} rel="noopener noreferrer">
            {copy('privacy.quranFoundationLinkLabel')}
          </a>
          <a href={reportHref}>{copy('privacy.reportLinkLabel')}</a>
        </div>
      </section>
    </StaticDoc>
  );
}
