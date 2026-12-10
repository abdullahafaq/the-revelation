import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './ExploreSkeleton.module.css';

const CARDS = 4;

const HERO = {
  '--hero-d': `${heroGeometry('feelings', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('feelings', 'mobile').heroHeight}px`,
} as CSSProperties;

/** Loading shape for /explore: the hero's lines and the two-column painted card grid. */
export function ExploreSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} style={HERO}>
        <Skeleton width={96} height={14} shape="text" />
        <Skeleton className={styles.title} />
        <Skeleton className={styles.lead} shape="text" />
      </div>
      <div className={styles.body}>
        <div className={styles.grid}>
          {Array.from({ length: CARDS }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
            <Skeleton key={i} className={styles.card} />
          ))}
        </div>
      </div>
    </div>
  );
}
