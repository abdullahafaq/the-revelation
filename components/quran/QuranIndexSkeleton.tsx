import { Skeleton } from '@/components/ui/Skeleton';
import styles from './QuranIndexSkeleton.module.css';

const CARDS = 8;

/** The index's loading shape: the hero's title block, the toolbar, then a grid of surah cards. */
export function QuranIndexSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero}>
        <Skeleton width={150} height={14} shape="text" />
        <Skeleton width={320} height={72} />
      </div>
      <div className={styles.body}>
        <Skeleton shape="pill" className={styles.toolbar} />
        <Skeleton shape="pill" className={styles.filters} />
        <div className={styles.grid}>
          {Array.from({ length: CARDS }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
            <Skeleton key={i} className={styles.card} />
          ))}
        </div>
      </div>
    </div>
  );
}
