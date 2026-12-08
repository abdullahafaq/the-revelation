import type { ReactNode } from 'react';
import styles from './DraftLabel.module.css';

export interface DraftLabelProps {
  children: ReactNode;
}

export function DraftLabel({ children }: DraftLabelProps) {
  return <span className={styles.label}>{children}</span>;
}
