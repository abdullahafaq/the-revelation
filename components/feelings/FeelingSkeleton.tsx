import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './FeelingSkeleton.module.css';

// The painted hero's heights, so the page does not jump when the painting arrives.
const HERO = {
  '--hero-d': `${heroGeometry('feeling', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('feeling', 'mobile').heroHeight}px`,
} as CSSProperties;

/** One feeling's loading shape: the hero's controls and heading, then the reading card. */
export function FeelingSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} style={HERO}>
        <div className={styles.row}>
          <Skeleton shape="pill" className={styles.back} />
          <Skeleton shape="text" width={120} />
        </div>
        <Skeleton className={styles.word} />
        <Skeleton className={styles.heading} />
      </div>
      <div className={styles.body}>
        <Skeleton className={styles.card} />
      </div>
    </div>
  );
}
