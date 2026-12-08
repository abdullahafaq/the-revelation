import type { ReactNode } from 'react';
import { starPath } from '@/lib/ui/star';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  /** Replaces the default gold 8-point star. */
  icon?: ReactNode;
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

export function EmptyState({ title, body, action, icon }: EmptyStateProps) {
  return (
    <div className={styles.card}>
      {icon ?? <Star />}
      <p className={styles.title}>{title}</p>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action}
    </div>
  );
}
