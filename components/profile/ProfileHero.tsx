'use client';

import { type QuranIdArt, QuranIdButton } from '@/components/account/QuranIdButton';
import { useSignOut } from '@/components/account/use-sign-out';
import { Button } from '@/components/ui/Button';
import { useAccount } from '@/lib/account/AccountProvider';
import { initialsOf } from '@/lib/account/initial';
import { fill } from '@/lib/text/template';
import { ProfileBadge } from './ProfileBadge';
import styles from './ProfileHero.module.css';
import { ProfileHeroGhost } from './ProfileHeroGhost';

interface ProfileHeroCopy {
  guestName: string;
  badgeAria: string;
  signedInLine: string;
  signedOutLine: string;
  signInButton: string;
  signOutButton: string;
}

interface ProfileHeroProps {
  copy: ProfileHeroCopy;
  /** The toasts a sign-out ends with. */
  signOutCopy: { toastSignedOut: string; signOutFailed: string };
  /** `/api/auth/login`, coming back here. */
  signInHref: string;
  /** The partner kit's Dark button: the hero's painting is light where it sits. */
  quranIdArt: QuranIdArt;
}

/** The Profile board's hero text: the badge, the name, the Quran ID line and Sign in or Sign out. */
export function ProfileHero({ copy, signOutCopy, signInHref, quranIdArt }: ProfileHeroProps) {
  const { status, firstName } = useAccount();
  const { leave, leaving } = useSignOut(signOutCopy);
  const signedIn = status === 'signed-in';
  const name = signedIn && firstName ? firstName : copy.guestName;
  const initial = signedIn ? initialsOf(firstName) : null;

  return (
    <div className={styles.row}>
      <ProfileBadge label={fill(copy.badgeAria, { name })} initial={initial} />
      {status === 'loading' ? (
        <ProfileHeroGhost />
      ) : (
        <>
          <div className={styles.text}>
            <h1 className={styles.name}>{name}</h1>
            <p className={styles.line}>{signedIn ? copy.signedInLine : copy.signedOutLine}</p>
          </div>
          {signedIn ? (
            <Button
              variant="glass"
              tone="art"
              className={styles.signOut}
              onClick={() => void leave()}
              loading={leaving}
            >
              {copy.signOutButton}
            </Button>
          ) : (
            <QuranIdButton href={signInHref} label={copy.signInButton} art={quranIdArt} surface="light" />
          )}
        </>
      )}
    </div>
  );
}
