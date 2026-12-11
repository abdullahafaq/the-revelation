import { Skeleton } from '@/components/ui/Skeleton';
import { copy } from '@/lib/content/copy';
import styles from './loading.module.css';

export default function MushafLoading() {
  return (
    <div className={styles.page} role="status" aria-label={copy('common.loading')}>
      <div className={styles.book}>
        <Skeleton width="100%" height="100%" shape="block" />
      </div>
    </div>
  );
}
