import { Skeleton } from '@/components/ui/Skeleton';
import styles from './WelcomeSkeleton.module.css';

interface WelcomeSkeletonProps {
  /** Read out while the page loads; the shapes themselves are hidden from assistive tech. */
  label: string;
}

/** /welcome while it loads: the dark stage, the heading and the three starts, where they will be. */
export function WelcomeSkeleton({ label }: WelcomeSkeletonProps) {
  return (
    <div className={styles.stage} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.inner} aria-hidden="true">
        <Skeleton shape="circle" width={32} height={32} className={styles.logo} />
        <div className={styles.intro}>
          <Skeleton className={styles.heading} />
          <Skeleton shape="text" width="min(52ch, 90%)" />
        </div>
        <div className={styles.cards}>
          <Skeleton className={styles.card} />
          <Skeleton className={styles.card} />
          <Skeleton className={styles.card} />
        </div>
        <Skeleton shape="pill" width={180} height={44} className={styles.quiet} />
      </div>
    </div>
  );
}
