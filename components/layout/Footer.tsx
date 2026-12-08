import { FooterLinks } from '@/components/layout/FooterLinks';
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
  /** On the landing page the footer sits on the painted night, with no sunset band of its own. */
  painted?: boolean;
}

/** The sunset band (ivory → amber → navy) and the navy footer on every app page. */
export function Footer({ translation, recitation, painted = false }: FooterProps) {
  const site = getSite();
  const credit = copy('footer.credit', {
    translation: translation ?? copy('footer.defaultTranslation'),
    recitation: recitation ? copy('footer.creditRecitation', { recitation }) : '',
  });

  return (
    <>
      {painted ? null : <div className={styles.dusk} aria-hidden="true" />}
      <footer className={[styles.footer, painted ? styles.painted : ''].filter(Boolean).join(' ')}>
        <div className={styles.inner}>
          <div className={styles.row}>
            <div className={styles.brand}>
              <Logo name={site.name} mark={copy('shell.logoMark')} tone="light" size={30} />
              <p className={styles.tagline}>{site.tagline}</p>
            </div>
            <nav aria-label={copy('shell.footerNavLabel')} className={styles.nav}>
              <FooterLinks
                phoneRowBreak={PHONE_ROW_BREAK}
                links={site.footerLinks.map((link) => ({
                  id: link.id,
                  href: link.href,
                  label: pageCopy('footer', link.id),
                  external: isExternalHref(link.href),
                }))}
              />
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
          <p className={styles.credit}>
            {credit} ·{' '}
            <a href={site.quranFoundationUrl} rel="noopener noreferrer" className={styles.creditLink}>
              {copy('footer.fontsCredit')}
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
