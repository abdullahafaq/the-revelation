import type { CSSProperties, ReactNode } from 'react';
import styles from './TodayCard.module.css';

interface TodayCardProps {
  /** The card's heading id; a loading card has none and says it is busy instead. */
  labelledBy?: string | undefined;
  /** Position in the page's entrance stagger. */
  index: number;
  className?: string | undefined;
  children: ReactNode;
}

/** The ivory surface every Today card sits on (the board's `surf`), rising in with its neighbours. */
export function TodayCard({ labelledBy, index, className, children }: TodayCardProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      aria-busy={labelledBy ? undefined : true}
      className={[styles.card, className ?? ''].filter(Boolean).join(' ')}
      style={{ '--i': index } as CSSProperties}
    >
      {children}
    </section>
  );
}
