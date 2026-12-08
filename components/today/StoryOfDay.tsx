import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { StoryView } from '@/lib/today/view';
import styles from './StoryOfDay.module.css';

interface StoryOfDayProps {
  heading: string;
  /** null until the browser knows today's date. */
  view: StoryView | null;
  linkLabel: string;
}

/**
 * The story of the day (board §4): the whole card opens that surah's story in the reader. Its name is
 * its visible text (kicker, title, line, "Read the story"), so what is read out matches what is seen.
 */
export function StoryOfDay({ heading, view, linkLabel }: StoryOfDayProps) {
  return (
    <section aria-labelledby="sod-h" className={styles.section}>
      <h2 id="sod-h" className={styles.heading}>
        {heading}
      </h2>
      {view ? (
        <Link href={view.href} className={styles.card}>
          <picture className={styles.picture}>
            {view.image.portrait ? <source media="(max-width: 743px)" srcSet={view.image.portrait} /> : null}
            <img src={view.image.src} alt="" className={styles.image} loading="lazy" decoding="async" />
          </picture>
          <span aria-hidden="true" className={styles.shade} />
          <span className={styles.kicker}>{view.kicker}</span>
          <span className={styles.title}>{view.title}</span>
          <span className={styles.text}>{view.text}</span>
          <span className={styles.pill}>
            {linkLabel}
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      ) : (
        <div className={styles.placeholder} aria-hidden="true" />
      )}
    </section>
  );
}
