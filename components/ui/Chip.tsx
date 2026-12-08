import type { ReactNode } from 'react';
import styles from './Chip.module.css';

export interface ChipProps {
  selected?: boolean;
  onClick?: () => void;
  /** `tag` is the soft gold label; `filter` is the outlined filter that turns ink when on (Quran index). */
  variant?: 'tag' | 'filter';
  children: ReactNode;
}

export function Chip({ selected = false, onClick, variant = 'tag', children }: ChipProps) {
  const classes = [
    styles.chip,
    variant === 'filter' ? styles.filter : '',
    selected ? styles.selected : '',
    onClick ? styles.interactive : '',
  ]
    .filter(Boolean)
    .join(' ');
  if (!onClick) return <span className={classes}>{children}</span>;
  return (
    <button type="button" className={classes} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
