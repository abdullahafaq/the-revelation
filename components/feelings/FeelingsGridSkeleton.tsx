import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './FeelingsGridSkeleton.module.css';

const TILES = 10;

// The painted hero's heights, so the page does not jump when the painting arrives.
const HERO = {
  '--hero-d': `${heroGeometry('feelings', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('feelings', 'mobile').heroHeight}px`,
} as CSSProperties;

/** The grid's loading shape: the hero's three lines, then the feelings' cards. */
export function FeelingsGridSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} style={HERO}>
        <Skeleton width={120} height={14} shape="text" />
        <Skeleton className={styles.title} />
        <Skeleton className={styles.lead} shape="text" />
      </div>
      <div className={styles.body}>
        <div className={styles.grid}>
          {Array.from({ length: TILES }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
            <Skeleton key={i} className={styles.tile} />
          ))}
        </div>
      </div>
    </div>
  );
}
