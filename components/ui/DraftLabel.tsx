import type { ReactNode } from 'react';
import styles from './DraftLabel.module.css';

export interface DraftLabelProps {
  children: ReactNode;
  /** `art` for a label set over a painting, where the ivory-page gold is too dark to read. */
  tone?: 'light' | 'art';
}

export function DraftLabel({ children, tone = 'light' }: DraftLabelProps) {
  return <span className={tone === 'art' ? `${styles.label} ${styles.art}` : styles.label}>{children}</span>;
}
