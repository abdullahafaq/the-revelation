import { Skeleton } from '@/components/ui/Skeleton';
import blocks from './blocks.module.css';
import styles from './PractiseSkeleton.module.css';

/** The shape of Home while this device's own history is read. */
export function PractiseSkeleton() {
  return (
    <div className={styles.grid} role="status" aria-busy="true">
      {['lead', 'side'].map((id) => (
        <div key={id} className={`${blocks.card} ${styles.card}`}>
          <Skeleton width={150} height={13} shape="text" />
          <Skeleton width="56%" height={34} shape="text" />
          <Skeleton width="38%" height={14} shape="text" />
        </div>
      ))}
    </div>
  );
}
