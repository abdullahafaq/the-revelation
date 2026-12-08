import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import styles from './LandingCard.module.css';
import reveal from './Reveal.module.css';

interface LandingCardProps {
  title: string;
  line: string;
  /** Stagger position for the reveal. */
  index: number;
  tone?: 'dark' | 'ivory';
  className?: string | undefined;
  bodyClassName?: string | undefined;
  /** Sits behind the card's content (the story card's painting). */
  backdrop?: ReactNode;
  children: ReactNode;
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLElement>) => void;
}

/** One card of the "What's inside" bento (the board's .rv-lcard). */
export function LandingCard({
  title,
  line,
  index,
  tone = 'dark',
  className,
  bodyClassName,
  backdrop,
  children,
  onPointerEnter,
  onPointerLeave,
}: LandingCardProps) {
  return (
    <article
      className={[styles.card, tone === 'ivory' ? styles.ivory : '', reveal.reveal, className ?? '']
        .filter(Boolean)
        .join(' ')}
      style={{ '--i': index } as CSSProperties}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {backdrop}
      <div className={[styles.body, bodyClassName ?? ''].filter(Boolean).join(' ')}>
        <div className={styles.head}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.line}>{line}</p>
        </div>
        {children}
      </div>
    </article>
  );
}
