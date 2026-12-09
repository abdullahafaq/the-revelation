'use client';

import type { CSSProperties } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { initialsOf } from '@/lib/account/initial';
import styles from './AccountBadge.module.css';

interface AccountBadgeProps {
  /** Shown until a signed-in reader's initials are known, and whenever there is no first name. */
  icon: IconName;
  /** The icon's box, which the initials keep, so the nav never shifts when they appear. */
  size: number;
  /**
   * Draws the board's gold circle inside the box, with the type scaled to it (the tab bar's icon
   * slot). Without it the link around is the circle, at the board's 14 px.
   */
  disc?: boolean;
}

/**
 * The signed-in reader's initials, as the board's nav draws its Profile button. Filled in on the
 * client after `/api/auth/me`, so the cached HTML always has the icon. Decorative: the link around
 * it is named.
 */
export function AccountBadge({ icon, size, disc = false }: AccountBadgeProps) {
  const { status, firstName } = useAccount();
  const initials = status === 'signed-in' ? initialsOf(firstName) : null;
  return (
    <span
      className={styles.box}
      data-disc={(disc && initials !== null) || undefined}
      style={{ '--badge-size': `${size}px` } as CSSProperties}
    >
      {initials ? (
        <span className={styles.initials} aria-hidden="true">
          {initials}
        </span>
      ) : (
        <Icon name={icon} size={size} />
      )}
    </span>
  );
}
