import { starPath } from '@/lib/ui/star';
import styles from './ProfileBadge.module.css';

const OUTER = starPath(12, 12, 12);
const INNER = starPath(12, 12, 8.6);
const GRADIENT = 'profile-badge-gold';

interface ProfileBadgeProps {
  /** Names the badge for a screen reader. */
  label: string;
  /** The reader's initial; none draws the star alone, as for a guest. */
  initial: string | null;
}

/** The gold eight-point star at the head of the hero, with the reader's initial in it. */
export function ProfileBadge({ label, initial }: ProfileBadgeProps) {
  return (
    <span className={styles.badge}>
      <svg role="img" aria-label={label} viewBox="0 0 24 24" className={styles.star}>
        <defs>
          <linearGradient id={GRADIENT} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={styles.top} />
            <stop offset="1" className={styles.bottom} />
          </linearGradient>
        </defs>
        <path d={OUTER} className={styles.fill} fill={`url(#${GRADIENT})`} />
        <path d={INNER} className={styles.inner} />
      </svg>
      {initial ? (
        <span className={styles.initial} aria-hidden="true">
          {initial}
        </span>
      ) : null}
    </span>
  );
}
