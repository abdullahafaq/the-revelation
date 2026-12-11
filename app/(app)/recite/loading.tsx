import { Skeleton } from '@/components/ui/Skeleton';
import { copy } from '@/lib/content/copy';
import styles from './loading.module.css';

export default function ReciteLoading() {
  return (
    <div className={styles.page} role="status" aria-label={copy('common.loading')}>
      <div className={styles.inner}>
        <Skeleton width={120} height={14} shape="pill" />
        <Skeleton width={220} height={48} shape="text" />
        <Skeleton width={320} height={22} shape="text" />
        <div className={styles.cards}>
          <Skeleton width="100%" height={220} shape="block" />
          <Skeleton width="100%" height={220} shape="block" />
        </div>
      </div>
    </div>
  );
}
