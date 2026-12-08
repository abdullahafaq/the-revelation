import type { ReactNode } from 'react';
import styles from './Kicker.module.css';

/** The small gold label at the top of a Today card. */
export function Kicker({
  id,
  tone = 'card',
  children,
}: {
  id?: string;
  tone?: 'card' | 'art';
  children: ReactNode;
}) {
  return (
    <p id={id} className={`${styles.kicker} ${tone === 'art' ? styles.art : ''}`}>
      {children}
    </p>
  );
}
