import type { ReactNode } from 'react';
import styles from './Kicker.module.css';

interface KickerProps {
  id?: string;
  tone?: 'card' | 'art';
  /** When the kicker names its card, it is the card's heading (so heading navigation finds it). */
  heading?: boolean;
  children: ReactNode;
}

/** The small gold label at the top of a Today card. */
export function Kicker({ id, tone = 'card', heading = false, children }: KickerProps) {
  const Tag = heading ? 'h2' : 'p';
  return (
    <Tag id={id} className={`${styles.kicker} ${tone === 'art' ? styles.art : ''}`}>
      {children}
    </Tag>
  );
}
