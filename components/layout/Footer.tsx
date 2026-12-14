import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { NewsletterForm } from '@/components/newsletter/NewsletterForm';
import { Button } from '@/components/ui/Button';
import { copy, copyGroup, pageCopy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getSite } from '@/lib/content/site';
import { isExternalHref } from '@/lib/ui/links';
import styles from './Footer.module.css';

interface FooterProps {
  /** The reader's chosen translation; defaults to the site's. */
  translation?: string;
  /** Shown once a reciter is chosen (M3). */
  recitation?: string;
  /** On the landing page the footer sits on the painted night, with no sunset band of its own. */
  painted?: boolean;
}

function FooterLink({ href, label }: { href: string; label: string }) {
  const external = isExternalHref(href);
  if (external || href.startsWith('mailto:')) {
    return (
      <a href={href} className={styles.link} rel={external ? 'noopener noreferrer' : undefined}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={styles.link}>
      {label}
    </Link>
  );
}

/** The sunset band (ivory → amber → navy), then the signup and every section in columns. */
export function Footer({ translation, recitation, painted = false }: FooterProps) {
  const site = getSite();
  const painting = painted ? null : getImage(site.heroes.footer);
  const credit = copy('footer.credit', {
    translation: translation ?? copy('footer.defaultTranslation'),
    recitation: recitation ? copy('footer.creditRecitation', { recitation }) : '',
  });

  return (
    <>
      {painted ? null : <div className={styles.dusk} aria-hidden="true" />}
      <footer className={[styles.footer, painted ? styles.painted : ''].filter(Boolean).join(' ')}>
        {painting ? (
          <picture className={styles.painting}>
            {painting.portrait ? <source media="(max-width: 743px)" srcSet={painting.portrait} /> : null}
            <img
              src={painting.src}
              width={painting.width}
              height={painting.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </picture>
        ) : null}
        <div className={styles.inner}>
          <div className={styles.top}>
            <div className={styles.lead}>
              <Logo name={site.name} tone="light" size={34} />
              <NewsletterForm copy={copyGroup('newsletter')} />
            </div>
            <nav aria-label={copy('shell.footerNavLabel')} className={styles.nav}>
              {site.footerGroups.map((group) => (
                <div key={group.id} className={styles.group}>
                  <h2 id={`footer-${group.id}`} className={styles.groupTitle}>
                    {pageCopy('footer', group.id)}
                  </h2>
                  <ul aria-labelledby={`footer-${group.id}`} className={styles.links}>
                    {group.links.map((link) => (
                      <li key={link.id}>
                        <FooterLink href={link.href} label={pageCopy('footer', link.id)} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          <div className={styles.base}>
            <p className={styles.credit}>
              {credit} ·{' '}
              <a href={site.quranFoundationUrl} rel="noopener noreferrer" className={styles.creditLink}>
                {copy('footer.fontsCredit')}
              </a>
            </p>
            <Button
              variant="glass"
              size="sm"
              tone="art"
              href="#top"
              iconEnd={<span aria-hidden="true">↑</span>}
            >
              {copy('footer.backToTop')}
            </Button>
          </div>
        </div>
      </footer>
    </>
  );
}
