import { AccountCardSkeleton } from '@/components/account/AccountCardSkeleton';
import { Skeleton } from '@/components/ui/Skeleton';
import { copy, copyGroup } from '@/lib/content/copy';
import styles from './page.module.css';

export default function Loading() {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{copy('common.loading')}</span>
      <Skeleton shape="text" width="8ch" className={styles.headingSkeleton} />
      <AccountCardSkeleton copy={copyGroup('account')} />
    </div>
  );
}
