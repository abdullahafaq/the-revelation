import type { ReactNode } from 'react';
import styles from './Chip.module.css';

export interface ChipProps {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

export function Chip({ selected = false, onClick, children }: ChipProps) {
  const classes = [styles.chip, selected ? styles.selected : '', onClick ? styles.interactive : '']
    .filter(Boolean)
    .join(' ');
  if (!onClick) return <span className={classes}>{children}</span>;
  return (
    <button type="button" className={classes} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
