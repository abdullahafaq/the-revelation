'use client';

import { useEffect, useState } from 'react';
import { type QuranIdArt, QuranIdButton } from '@/components/account/QuranIdButton';
import { useSignOut } from '@/components/account/use-sign-out';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAccount } from '@/lib/account/AccountProvider';
import { initialsOf } from '@/lib/account/initial';
import { type ChapterSurahs, currentChapter } from '@/lib/profile/chapter';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { fill } from '@/lib/text/template';
import { ProfileBadge } from './ProfileBadge';
import styles from './ProfileHero.module.css';
import { ProfileHeroGhost } from './ProfileHeroGhost';

interface ProfileHeroCopy {
  guestName: string;
  badgeAria: string;
  bannerKickerInChapter: string;
  bannerKickerComplete: string;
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
  /** The road's chapters, to say which one the reader is in. */
  chapters: readonly ChapterSurahs[];
}

/** Which chapter line to show: nothing while it is read, nothing if progress can't be read. */
function useKicker(copy: ProfileHeroCopy, chapters: readonly ChapterSurahs[]): string | null | undefined {
  const store = useProgress();
  const [kicker, setKicker] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    store
      .getReadSurahs()
      .then((read) => {
        if (!current) return;
        const chapter = currentChapter(chapters, read);
        setKicker(
          chapter === null ? copy.bannerKickerComplete : fill(copy.bannerKickerInChapter, { chapter }),
        );
      })
      .catch(() => {
        if (current) setKicker(null);
      });
    return () => {
      current = false;
    };
  }, [store, chapters, copy.bannerKickerComplete, copy.bannerKickerInChapter]);

  return kicker;
}

/** The Profile board's hero text: the badge, the name, the Quran ID line and Sign in or Sign out. */
export function ProfileHero({ copy, signOutCopy, signInHref, quranIdArt, chapters }: ProfileHeroProps) {
  const { status, firstName } = useAccount();
  const { leave, leaving } = useSignOut(signOutCopy);
  const kicker = useKicker(copy, chapters);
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
            <p className={styles.kicker}>
              {kicker === undefined ? <Skeleton shape="text" width="16ch" /> : kicker}
            </p>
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
