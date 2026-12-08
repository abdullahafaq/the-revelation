import { Skeleton } from '@/components/ui/Skeleton';
import styles from './PageSkeleton.module.css';

interface PageSkeletonProps {
  /** Read out while the page loads; the shapes themselves are hidden from assistive tech. */
  label: string;
  cards?: number;
}

/** The app pages' loading shape: a hero (eyebrow, title, lead) over a grid of cards. */
export function PageSkeleton({ label, cards = 6 }: PageSkeletonProps) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      {/* Live regions read their text, not aria-label. */}
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero}>
        <Skeleton shape="text" width="12ch" />
        <Skeleton shape="block" className={styles.title} />
        <Skeleton shape="text" width="min(34ch, 80%)" />
      </div>
      <div className={styles.grid}>
        {Array.from({ length: cards }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with a fixed count.
          <Skeleton key={i} shape="block" className={styles.card} />
        ))}
      </div>
    </div>
  );
}
