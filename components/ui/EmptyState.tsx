import type { ReactNode } from 'react';
import { starPath } from '@/lib/ui/star';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  /** Replaces the default gold 8-point star. */
  icon?: ReactNode;
  /** Render the title as an h1 when EmptyState is the whole page (e.g. 404). */
  headingAs?: 'p' | 'h1';
}

const STAR = starPath(12, 12, 10);

function Star() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="80"
      height="80"
      viewBox="0 0 24 24"
      className={styles.star}
    >
      <path d={STAR} />
    </svg>
  );
}

export function EmptyState({ title, body, action, icon, headingAs = 'p' }: EmptyStateProps) {
  const Title = headingAs;
  return (
    <div className={styles.card}>
      {icon ?? <Star />}
      <Title className={styles.title}>{title}</Title>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action}
    </div>
  );
}
