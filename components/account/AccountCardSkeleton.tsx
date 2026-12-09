import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { AccountCopy } from '@/lib/account/sync-text';
import styles from './AccountRow.module.css';

interface AccountCardSkeletonProps {
  copy: Pick<AccountCopy, 'signedOutLine' | 'signInButton' | 'signedInLine' | 'signOutButton'>;
  /** Read out while it shows; left out where the page around it already says it is loading. */
  loadingLabel?: string;
}

/** One row's own line and button, laid out but unseen under the shimmer, so it wraps as that row does. */
function GhostRow({
  line,
  button,
  className,
}: {
  line: string;
  button: ReactNode;
  className: string | undefined;
}) {
  return (
    <div className={`${styles.row} ${className}`} aria-hidden="true">
      <span className={`${styles.label} ${styles.ghost}`}>
        <span className={styles.unseen}>{line}</span>
        <Skeleton
          shape="text"
          width="100%"
          height="100%"
          className={`${styles.cover} ${styles.coverLines}`}
        />
      </span>
      <span className={styles.ghost}>
        {button}
        <Skeleton shape="pill" width="100%" height="100%" className={styles.cover} />
      </span>
    </div>
  );
}

/**
 * The account card while `/api/auth/me` answers. It holds both rows' shapes and shows the one this
 * device last saw (`<html data-account>`, set before the first paint), signed out when there is no
 * hint, so the card keeps its height when the real row lands.
 */
export function AccountCardSkeleton({ copy, loadingLabel }: AccountCardSkeletonProps) {
  const status = loadingLabel === undefined ? {} : { role: 'status', 'aria-busy': true };
  return (
    <div className={styles.card} {...status}>
      {loadingLabel === undefined ? null : <span className="visually-hidden">{loadingLabel}</span>}
      <GhostRow
        line={copy.signedOutLine}
        className={styles.ghostOut}
        button={
          <Button disabled tabIndex={-1} className={styles.unseen}>
            {copy.signInButton}
          </Button>
        }
      />
      <GhostRow
        line={copy.signedInLine}
        className={styles.ghostIn}
        button={
          <Button variant="glass" disabled tabIndex={-1} className={styles.unseen}>
            {copy.signOutButton}
          </Button>
        }
      />
    </div>
  );
}
