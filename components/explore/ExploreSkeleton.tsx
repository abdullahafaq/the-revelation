import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { getExplore } from '@/lib/content/explore';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './ExploreSkeleton.module.css';

const HERO = {
  '--hero-d': `${heroGeometry('discover', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('discover', 'mobile').heroHeight}px`,
} as CSSProperties;

/** Loading shape for /explore: the hero's lines, then each row's heading and cards. */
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
        {getExplore().rows.map((row) => (
          <div key={row.id} className={styles.group}>
            <Skeleton className={styles.heading} />
            <div className={styles.row}>
              {row.cards.map((card) => (
                <Skeleton key={card.id} className={styles.card} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
