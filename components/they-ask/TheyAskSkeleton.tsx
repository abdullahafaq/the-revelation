import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './TheyAskSkeleton.module.css';

const CHIPS = 8;
const CARDS = 3;

const HERO = {
  '--hero-d': `${heroGeometry('feelings', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('feelings', 'mobile').heroHeight}px`,
} as CSSProperties;

/** Loading shape for /they-ask: hero lines, topic chips, and single-column question cards. */
export function TheyAskSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} style={HERO}>
        <Skeleton width={110} height={36} shape="text" />
        <Skeleton className={styles.title} />
        <Skeleton className={styles.lead} shape="text" />
      </div>
      <div className={styles.body}>
        <div className={styles.chips}>
          {Array.from({ length: CHIPS }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
            <Skeleton key={i} className={styles.chip} />
          ))}
        </div>
        <div className={styles.list}>
          {Array.from({ length: CARDS }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
            <div key={i} className={styles.card}>
              <Skeleton width={120} height={14} shape="text" />
              <Skeleton className={styles.heading} />
              <Skeleton className={styles.verse} />
              <Skeleton className={styles.line} shape="text" />
              <Skeleton className={styles.lineShort} shape="text" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
