'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAccount } from '@/lib/account/AccountProvider';
import { useSync } from '@/lib/account/SyncProvider';
import { type AccountCopy, offerLine } from '@/lib/account/sync-text';
import styles from './AccountRow.module.css';

interface AccountRowProps {
  copy: AccountCopy;
  /** Read out while `/api/auth/me` answers. */
  loadingLabel: string;
  /** `/api/auth/login`, coming back here. */
  signInHref: string;
  credit: { label: string; href: string };
}

/**
 * The Profile board's account row (idLine, then Sign in or Sign out), with "Bring this device's
 * progress across" while this device has something the account lacks, and the credit Quran
 * Foundation asks for in settings.
 */
export function AccountRow({ copy, loadingLabel, signInHref, credit }: AccountRowProps) {
  const { status, signOut } = useAccount();
  const { plan, wantPlan, openSheet } = useSync();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  useEffect(wantPlan, [wantPlan]);

  const leave = async () => {
    setLeaving(true);
    try {
      await signOut();
      toast({ message: copy.toastSignedOut });
    } catch {
      toast({ message: copy.signOutFailed });
    } finally {
      setLeaving(false);
    }
  };

  const signedIn = status === 'signed-in';
  return (
    <>
      <div className={styles.card}>
        {status === 'loading' ? (
          <div className={styles.row} role="status" aria-busy="true">
            <span className="visually-hidden">{loadingLabel}</span>
            <Skeleton shape="text" width="22ch" />
            <Skeleton shape="pill" width="12ch" />
          </div>
        ) : (
          <div className={styles.row}>
            <span className={styles.label}>{signedIn ? copy.signedInLine : copy.signedOutLine}</span>
            {signedIn ? (
              <Button variant="glass" onClick={() => void leave()} loading={leaving}>
                {copy.signOutButton}
              </Button>
            ) : (
              <Button href={signInHref} native>
                {copy.signInButton}
              </Button>
            )}
          </div>
        )}
        {signedIn && plan ? (
          <button type="button" className={`${styles.row} ${styles.action}`} onClick={openSheet}>
            <span className={styles.text}>
              <span className={styles.label}>{copy.bringAcrossRow}</span>
              <span className={styles.sub}>{offerLine(plan, copy)}</span>
            </span>
            <Icon name="right" size={18} />
          </button>
        ) : null}
      </div>
      <p className={styles.credit}>
        <a href={credit.href} rel="noopener noreferrer" className={styles.creditLink}>
          {credit.label}
        </a>
      </p>
    </>
  );
}
