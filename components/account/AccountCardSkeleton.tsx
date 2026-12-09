import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { AccountCopy } from '@/lib/account/sync-text';
import styles from './AccountRow.module.css';

interface AccountCardSkeletonProps {
  copy: Pick<AccountCopy, 'signedOutLine' | 'signInButton'>;
  /** Read out while it shows; left out where the page around it already says it is loading. */
  loadingLabel?: string;
}

/**
 * The account card while `/api/auth/me` answers. It lays out the signed-out row's own line and
 * button, unseen under the shimmer, so it wraps as that row does at every width and the card keeps
 * its height when the row lands.
 */
export function AccountCardSkeleton({ copy, loadingLabel }: AccountCardSkeletonProps) {
  const status = loadingLabel === undefined ? {} : { role: 'status', 'aria-busy': true };
  return (
    <div className={styles.card}>
      <div className={styles.row} {...status}>
        {loadingLabel === undefined ? null : <span className="visually-hidden">{loadingLabel}</span>}
        <span className={`${styles.label} ${styles.ghost}`} aria-hidden="true">
          <span className={styles.unseen}>{copy.signedOutLine}</span>
          <Skeleton
            shape="text"
            width="100%"
            height="100%"
            className={`${styles.cover} ${styles.coverLines}`}
          />
        </span>
        <span className={styles.ghost} aria-hidden="true">
          <Button disabled tabIndex={-1} className={styles.unseen}>
            {copy.signInButton}
          </Button>
          <Skeleton shape="pill" width="100%" height="100%" className={styles.cover} />
        </span>
      </div>
    </div>
  );
}
