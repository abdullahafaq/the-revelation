import { Skeleton } from '@/components/ui/Skeleton';
import styles from './JourneySkeleton.module.css';

/**
 * The journey's first paint: the painted base, the header's three lines and a road-shaped bar in a
 * box the CSS sizes for both layouts, so the road arriving shifts nothing.
 */
export function JourneySkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.header}>
        <Skeleton width={120} height={14} shape="text" />
        <Skeleton width={280} height={44} className={styles.title} />
        <Skeleton width={360} height={18} shape="text" className={styles.line} />
      </div>
      <div className={styles.roadBox}>
        <Skeleton className={styles.road} />
      </div>
    </div>
  );
}
