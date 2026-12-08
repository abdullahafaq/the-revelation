import type { ReactNode } from 'react';
import styles from './Card.module.css';

export interface CardProps {
  as?: 'article' | 'div' | 'li' | 'section';
  interactive?: boolean;
  padding?: 'md' | 'lg';
  children: ReactNode;
  className?: string | undefined;
}

export function Card({
  as: Tag = 'div',
  interactive = false,
  padding = 'md',
  children,
  className,
}: CardProps) {
  const classes = [styles.card, styles[padding], interactive ? styles.interactive : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return <Tag className={classes}>{children}</Tag>;
}
