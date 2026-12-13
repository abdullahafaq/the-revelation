import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { getAmbientContent } from '@/lib/content/ambient';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './AmbientSkeleton.module.css';

const HERO = {
  '--hero-d': `${heroGeometry('discover', 'desktop').heroHeight}px`,
  '--hero-m': `${heroGeometry('discover', 'mobile').heroHeight}px`,
} as CSSProperties;

/** Loading shape for /ambient: the hero's lines, the feature card, then the sets. */
export function AmbientSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} style={HERO}>
        <Skeleton className={styles.title} />
        <Skeleton className={styles.lead} shape="text" />
      </div>
      <div className={styles.body}>
        <Skeleton className={styles.feature} />
        <div className={styles.row}>
          {getAmbientContent().shelves.map((shelf) => (
            <Skeleton key={shelf.id} className={styles.card} />
          ))}
        </div>
      </div>
    </div>
  );
}
