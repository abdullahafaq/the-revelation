'use client';

import { type CSSProperties, useId } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { initialOf } from '@/lib/account/initial';
import { starPath } from '@/lib/ui/star';
import styles from './AccountBadge.module.css';

// The Profile board's badge on its 24-unit grid: the gold star (R 11) and its inner line (R 8.6).
const STAR = starPath(12, 12, 11);
const STAR_INNER = starPath(12, 12, 8.6);

interface AccountBadgeProps {
  /** Shown until a signed-in reader's initial is known, and whenever there is no first name. */
  icon: IconName;
  /** The icon's box, which the badge fills exactly, so the nav never shifts when it appears. */
  size: number;
}

/**
 * The signed-in reader's initial in the Profile board's gold star. Filled in on the client after
 * `/api/auth/me`, so the cached HTML always has the icon. Decorative: the link around it is named.
 */
export function AccountBadge({ icon, size }: AccountBadgeProps) {
  const { status, firstName } = useAccount();
  const gradient = useId();
  const initial = status === 'signed-in' ? initialOf(firstName) : null;
  return (
    <span className={styles.box} style={{ '--badge-size': `${size}px` } as CSSProperties}>
      {initial ? (
        <span className={styles.badge} aria-hidden="true">
          <svg className={styles.star} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className={styles.top} />
                <stop offset="1" className={styles.bottom} />
              </linearGradient>
            </defs>
            {/* Inline fills: the tab bar fills its current icon's svg, and must not fill the badge. */}
            <path d={STAR} className={styles.edge} style={{ fill: `url(#${gradient})` }} />
            <path d={STAR_INNER} className={styles.inner} style={{ fill: 'none' }} />
          </svg>
          <span className={styles.initial}>{initial}</span>
        </span>
      ) : (
        <Icon name={icon} size={size} />
      )}
    </span>
  );
}
