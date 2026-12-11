import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { copy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getSite } from '@/lib/content/site';
import styles from './not-found.module.css';

export const metadata: Metadata = {
  title: copy('notFound.metaTitle'),
  robots: { index: false, follow: true },
};

/** Famous openings, through the short links (D-145), so a lost reader lands somewhere that matters. */
const STARTS = [
  { href: '/1:1', label: 'notFound.fatihah' },
  { href: '/2:255', label: 'notFound.kursi' },
  { href: '/kahf', label: 'notFound.kahf' },
  { href: '/mulk', label: 'notFound.mulk' },
] as const;

/** The 404: the cave of Hira at night, where revelation began, and the ways back (D-151). */
export default function NotFound() {
  const site = getSite();
  const art = getImage('scene.hira-night');
  return (
    <main className={styles.page} style={{ backgroundColor: art.base }}>
      <div className={styles.art} aria-hidden="true">
        <picture>
          {art.portrait ? <source media="(max-width: 743px)" srcSet={art.portrait} /> : null}
          <img src={art.src} alt="" className={styles.image} style={{ objectPosition: art.focal }} />
        </picture>
        <div className={styles.glow} />
        <div className={styles.shade} />
      </div>

      <header className={styles.bar}>
        <Link href="/" className={styles.home} aria-label={copy('notFound.homeAria')}>
          <Logo name={site.name} tone="light" size={32} />
        </Link>
      </header>

      <section className={styles.content} aria-labelledby="not-found-title">
        <p className={styles.numeral} lang="ar" dir="rtl" aria-hidden="true">
          {copy('notFound.numeral')}
        </p>
        <p className={styles.kicker}>{copy('notFound.kicker')}</p>
        <h1 id="not-found-title" className={styles.title}>
          {copy('notFound.title')}
        </h1>
        <p className={styles.lead}>{copy('notFound.lead')}</p>

        <div className={styles.actions}>
          <Button href="/today" tone="art" icon={<Icon name="today" size={16} />}>
            {copy('notFound.home')}
          </Button>
          <Button href="/quran" variant="glass" tone="art" icon={<Icon name="quran" size={16} />}>
            {copy('notFound.quran')}
          </Button>
          <Button href="/search" variant="glass" tone="art" icon={<Icon name="search" size={16} />}>
            {copy('notFound.search')}
          </Button>
        </div>

        <nav className={styles.starts} aria-label={copy('notFound.wander')}>
          <span className={styles.startsLabel}>{copy('notFound.wander')}</span>
          <ul className={styles.chips}>
            {STARTS.map((start) => (
              <li key={start.href}>
                <Link href={start.href} className={styles.chip}>
                  {copy(start.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </main>
  );
}
