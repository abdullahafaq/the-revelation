'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useSync } from '@/lib/account/SyncProvider';
import { type AccountCopy, offerLine } from '@/lib/account/sync-text';
import { AccountCardSkeleton } from './AccountCardSkeleton';
import styles from './AccountRow.module.css';
import { type QuranIdArt, QuranIdButton } from './QuranIdButton';
import { useSignOut } from './use-sign-out';

interface AccountRowProps {
  copy: AccountCopy;
  /** Read out while `/api/auth/me` answers. */
  loadingLabel: string;
  /** `/api/auth/login`, coming back here. */
  signInHref: string;
  /** The partner kit's Dark button: the card is a light surface where green would compete. */
  quranIdArt: QuranIdArt;
  credit: { label: string; href: string };
}

/**
 * The Profile board's account row (idLine, then Sign in or Sign out), with "Bring this device's
 * progress across" while this device has something the account lacks, and the credit Quran
 * Foundation asks for in settings.
 */
export function AccountRow({ copy, loadingLabel, signInHref, quranIdArt, credit }: AccountRowProps) {
  const { status } = useAccount();
  const { plan, wantPlan, openSheet } = useSync();
  const { leave, leaving } = useSignOut(copy);

  useEffect(wantPlan, [wantPlan]);

  const signedIn = status === 'signed-in';
  return (
    <>
      {status === 'loading' ? (
        <AccountCardSkeleton copy={copy} loadingLabel={loadingLabel} />
      ) : (
        <div className={styles.card}>
          <div className={styles.row}>
            <span className={styles.label}>{signedIn ? copy.signedInLine : copy.signedOutLine}</span>
            {signedIn ? (
              <Button variant="glass" onClick={() => void leave()} loading={leaving}>
                {copy.signOutButton}
              </Button>
            ) : (
              <QuranIdButton href={signInHref} label={copy.signInButton} art={quranIdArt} surface="light" />
            )}
          </div>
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
      )}
      <p className={styles.credit}>
        <a href={credit.href} rel="noopener noreferrer" className={styles.creditLink}>
          {credit.label}
        </a>
      </p>
    </>
  );
}
