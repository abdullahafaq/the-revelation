import type { ReactNode } from 'react';
import styles from './GlassPanel.module.css';

export interface GlassPanelProps {
  tone: 'navy' | 'ivory';
  as?: 'div' | 'section' | 'aside' | 'article' | 'nav';
  radius?: 'md' | 'lg';
  children: ReactNode;
  className?: string | undefined;
}

export function GlassPanel({ tone, as: Tag = 'div', radius = 'md', children, className }: GlassPanelProps) {
  const classes = [styles.panel, styles[tone], styles[radius], className ?? ''].filter(Boolean).join(' ');
  return <Tag className={classes}>{children}</Tag>;
}
