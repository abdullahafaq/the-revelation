import { Skeleton } from '@/components/ui/Skeleton';
import styles from './TodaySkeleton.module.css';

/** Today's loading shape: the greeting, then the bento (tall reading card beside two cards). */
export function TodaySkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero}>
        <Skeleton width={260} height={15} shape="text" />
        <Skeleton width={420} height={76} className={styles.title} />
        <Skeleton width={300} height={20} shape="text" />
      </div>
      <div className={styles.bento}>
        <Skeleton className={styles.reading} />
        <Skeleton className={styles.side} />
        <Skeleton className={styles.side} />
      </div>
    </div>
  );
}
