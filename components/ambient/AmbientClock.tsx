'use client';

import { useNow } from '@/lib/reader/use-now';
import styles from './AmbientClock.module.css';

/** The time, small and faint in the top corner, in the 12 or 24 hour form the device uses. */
export function AmbientClock() {
  const now = useNow();
  return (
    <time className={styles.clock}>
      {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
    </time>
  );
}
