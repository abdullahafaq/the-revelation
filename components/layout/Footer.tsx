import Link from 'next/link';
import { Fragment } from 'react';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { copy, pageCopy } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { isExternalHref } from '@/lib/ui/links';
import styles from './Footer.module.css';

/** On phones the board wraps the links into two rows of four. */
const PHONE_ROW_BREAK = 4;

interface FooterProps {
  /** The reader's chosen translation; defaults to the site's. */
  translation?: string;
  /** Shown once a reciter is chosen (M3). */
  recitation?: string;
}

/** The sunset band (ivory → amber → navy) and the navy footer on every app page. */
export function Footer({ translation, recitation }: FooterProps) {
  const site = getSite();
  const credit = copy('footer.credit', {
    translation: translation ?? copy('footer.defaultTranslation'),
    recitation: recitation ? copy('footer.creditRecitation', { recitation }) : '',
  });

  return (
    <>
      <div className={styles.dusk} aria-hidden="true" />
      <footer className={styles.footer}>
        <div className={styles.inner}>
          <div className={styles.row}>
            <div className={styles.brand}>
              <Logo name={site.name} mark={copy('shell.logoMark')} tone="light" size={30} />
              <p className={styles.tagline}>{site.tagline}</p>
            </div>
            <nav aria-label={copy('shell.footerNavLabel')} className={styles.nav}>
              <ul className={styles.links}>
                {site.footerLinks.map((link, index) => {
                  const external = isExternalHref(link.href);
                  return (
                    <Fragment key={link.id}>
                      {index === PHONE_ROW_BREAK ? (
                        <li aria-hidden="true" className={styles.rowBreak} />
                      ) : null}
                      <li className={styles.item} data-row-start={index === PHONE_ROW_BREAK || undefined}>
                        {external ? (
                          <a href={link.href} className={styles.link} rel="noopener noreferrer">
                            {pageCopy('footer', link.id)}
                          </a>
                        ) : (
                          <Link href={link.href} className={styles.link}>
                            {pageCopy('footer', link.id)}
                          </Link>
                        )}
                      </li>
                    </Fragment>
                  );
                })}
              </ul>
            </nav>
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
          <p className={styles.credit}>{credit}</p>
        </div>
      </footer>
    </>
  );
}
