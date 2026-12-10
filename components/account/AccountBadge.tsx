'use client';

import { Icon, type IconName } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { initialsOf } from '@/lib/account/initial';
import styles from './AccountBadge.module.css';

const STAR_POINTS =
  '50,16 61.72,27.72 78.28,27.72 78.28,44.28 90,56 78.28,67.72 78.28,84.28 61.72,84.28 50,96 38.28,84.28 21.72,84.28 21.72,67.72 10,56 21.72,44.28 21.72,27.72 38.28,27.72';

const ARABIC_RE = /[؀-ۿ]/;

type AvatarSize = 24 | 32 | 40 | 96;
type AvatarContext = 'on-dawn' | 'on-ivory' | 'on-night';

interface AccountBadgeProps {
  /** Surface context: on-dawn (landing nav), on-ivory (app nav), on-night (tab bar). */
  context: AvatarContext;
  /** Visible star size in pixels (24, 32, 40 or 96). */
  size?: AvatarSize;
  /** Optional signed-out icon fallback (used in the mobile tab bar to match sibling tab icons). */
  signedOutIcon?: IconName;
}

/**
 * The Round 12 star avatar: initials inside an eight-pointed star when signed in, or the
 * line-star outline (or sibling icon in the tab bar) when signed out. Decorative: the parent
 * link provides the accessible name and 44 px tap target.
 */
export function AccountBadge({ context, size = 32, signedOutIcon }: AccountBadgeProps) {
  const { status, firstName } = useAccount();
  const rawInitials = status === 'signed-in' ? initialsOf(firstName) : null;
  const isArabic = rawInitials ? ARABIC_RE.test(rawInitials) : false;
  const initials = rawInitials ? (isArabic ? ([...rawInitials][0] ?? rawInitials) : rawInitials) : null;

  if (!initials) {
    if (signedOutIcon) {
      return (
        <span className={styles.fallback} data-size={size} aria-hidden="true">
          <Icon name={signedOutIcon} size={size} />
        </span>
      );
    }
    return (
      <span
        className={`${styles.av} ${styles.out}`}
        data-context={context}
        data-size={size}
        aria-hidden="true"
      >
        <span className={styles.face}>
          <svg viewBox="0 6 100 100" aria-hidden="true">
            <polygon className={styles.outline} points={STAR_POINTS} />
          </svg>
        </span>
      </span>
    );
  }

  return (
    <span className={styles.av} data-context={context} data-size={size} aria-hidden="true">
      <span className={styles.face}>
        <svg viewBox="0 6 100 100" aria-hidden="true">
          <polygon className={`${styles.shape} ${styles.star}`} points={STAR_POINTS} />
        </svg>
        <span className={styles.initials} data-n={initials.length} lang={isArabic ? 'ar' : undefined}>
          {initials}
        </span>
      </span>
    </span>
  );
}
