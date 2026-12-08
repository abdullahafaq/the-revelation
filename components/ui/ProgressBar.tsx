'use client';

import { clampUnit, toPercent } from '@/lib/ui/progress';
import { useInViewOnce } from '@/lib/ui/useInViewOnce';
import styles from './ProgressBar.module.css';

export interface ProgressBarProps {
  value: number;
  label: string;
}

export function ProgressBar({ value, label }: ProgressBarProps) {
  const { ref, seen } = useInViewOnce<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={styles.bar}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={toPercent(value)}
    >
      <div className={styles.fill} style={{ transform: `scaleX(${seen ? clampUnit(value) : 0})` }} />
    </div>
  );
}
