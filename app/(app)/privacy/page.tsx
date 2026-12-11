import type { Metadata } from 'next';
import Link from 'next/link';
import { CookieSettingsButton } from '@/components/consent/CookieSettingsButton';
import { StaticDoc } from '@/components/static/StaticDoc';
import styles from '@/components/static/StaticDoc.module.css';
import { copy } from '@/lib/content/copy';
import { getLegal } from '@/lib/content/legal';
import type { LegalSection } from '@/lib/content/schemas';
import { getSite } from '@/lib/content/site';
import { profileHref } from '@/lib/profile/tab';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('privacy.metaTitle'),
  description: copy('privacy.metaDescription'),
  path: '/privacy',
});

function Section({ prefix, section }: { prefix: string; section: LegalSection }) {
  const id = `${prefix}-${section.id}`;
  return (
    <section aria-labelledby={id} className={styles.legalSection}>
      <h3 id={id}>{section.heading}</h3>
      {section.paragraphs?.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {section.items ? (
        <ul>
          {section.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {section.after?.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </section>
  );
}

export default function PrivacyPage() {
  const site = getSite();
  const legal = getLegal();
  const mailto = `mailto:${legal.contactEmail}`;

  return (
    <StaticDoc eyebrow={copy('privacy.eyebrow')} title={copy('privacy.title')} lead={copy('privacy.lead')}>
      <div className={styles.meta}>
        <p className={styles.updated}>{copy('privacy.updated', { date: legal.updated })}</p>
        <nav aria-label={copy('privacy.contentsLabel')} className={styles.links}>
          <a href="#privacy-heading">{copy('privacy.privacyHeading')}</a>
          <a href="#terms-heading">{copy('privacy.termsHeading')}</a>
        </nav>
      </div>

      <section aria-labelledby="privacy-heading">
        <h2 id="privacy-heading">{copy('privacy.privacyHeading')}</h2>
        {legal.privacy.map((section) => (
          <Section key={section.id} prefix="privacy" section={section} />
        ))}
        <div className={styles.links}>
          <CookieSettingsButton label={copy('privacy.cookieSettings')} />
          <Link href={profileHref('settings')}>{copy('privacy.settingsLinkLabel')}</Link>
          <a href={mailto}>{copy('privacy.contactLinkLabel', { email: legal.contactEmail })}</a>
        </div>
      </section>

      <section aria-labelledby="terms-heading">
        <h2 id="terms-heading">{copy('privacy.termsHeading')}</h2>
        {legal.terms.map((section) => (
          <Section key={section.id} prefix="terms" section={section} />
        ))}
        <div className={styles.links}>
          <Link href="/sources">{copy('privacy.sourcesLinkLabel')}</Link>
          <a href={site.quranFoundationUrl} rel="noopener noreferrer">
            {copy('privacy.quranFoundationLinkLabel')}
          </a>
          <a href={mailto}>{copy('privacy.contactLinkLabel', { email: legal.contactEmail })}</a>
        </div>
      </section>
    </StaticDoc>
  );
}
