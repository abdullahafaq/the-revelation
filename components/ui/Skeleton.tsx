import type { CSSProperties } from 'react';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  shape?: 'text' | 'block' | 'pill' | 'circle';
  className?: string | undefined;
}

export function Skeleton({ width, height, shape = 'block', className }: SkeletonProps) {
  const style: CSSProperties = { width, height };
  return (
    <span
      aria-hidden="true"
      className={[styles.skeleton, styles[shape], className ?? ''].filter(Boolean).join(' ')}
      style={style}
    />
  );
}
