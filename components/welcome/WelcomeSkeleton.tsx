import { Skeleton } from '@/components/ui/Skeleton';
import styles from './WelcomeSkeleton.module.css';

interface WelcomeSkeletonProps {
  /** Read out while the page loads; the shapes themselves are hidden from assistive tech. */
  label: string;
}

/** /welcome while it loads: the dark stage, the heading, and the panel of three starts where they will be. */
export function WelcomeSkeleton({ label }: WelcomeSkeletonProps) {
  return (
    <div className={styles.stage} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.top} aria-hidden="true">
        <Skeleton shape="circle" width={32} height={32} />
      </div>
      <div className={styles.main} aria-hidden="true">
        <div className={styles.intro}>
          <Skeleton className={styles.heading} />
          <Skeleton className={styles.heading} />
          <Skeleton shape="text" width="min(40ch, 90%)" />
        </div>
        <div className={styles.panel}>
          <Skeleton className={styles.row} />
          <Skeleton className={styles.row} />
          <Skeleton className={styles.row} />
        </div>
        <div className={styles.quiet}>
          <Skeleton shape="pill" width={237} height={48} />
        </div>
      </div>
    </div>
  );
}
