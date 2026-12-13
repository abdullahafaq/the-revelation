import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { copy } from '@/lib/content/copy';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './ReciteSkeleton.module.css';

/** Loading shape for /recite (the title, the round microphone, two cards) and /recite/practise (its title and blocks). */
export function ReciteSkeleton({ page }: { page: 'recite' | 'practise' }) {
  const hero = {
    '--hero-d': `${heroGeometry(page, 'desktop').heroHeight}px`,
    '--hero-m': `${heroGeometry(page, 'mobile').heroHeight}px`,
  } as CSSProperties;
  return (
    <div className={styles.page} data-page={page} role="status" aria-busy="true">
      <span className="visually-hidden">{copy('common.loading')}</span>
      <div className={styles.hero} style={hero}>
        <Skeleton width={160} height={14} shape="text" />
        <Skeleton className={styles.title} />
        {page === 'recite' ? (
          <Skeleton className={styles.orb} />
        ) : (
          <Skeleton width={280} height={18} shape="text" />
        )}
      </div>
      <div className={styles.body}>
        <Skeleton className={styles.block} />
        <Skeleton className={styles.block} />
      </div>
    </div>
  );
}
