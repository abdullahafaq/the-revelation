'use client';

import type { ReactNode } from 'react';
import { ringCircumference, ringDashOffset, toPercent } from '@/lib/ui/progress';
import { useInViewOnce } from '@/lib/ui/useInViewOnce';
import styles from './ProgressRing.module.css';

export interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  children?: ReactNode;
}

export function ProgressRing({ value, size = 64, strokeWidth = 6, label, children }: ProgressRingProps) {
  const { ref, seen } = useInViewOnce<HTMLDivElement>();
  const radius = (size - strokeWidth) / 2;
  const circumference = ringCircumference(radius);
  const offset = seen ? ringDashOffset(value, radius) : circumference;

  return (
    <div
      ref={ref}
      className={styles.ring}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={toPercent(value)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className={styles.track} cx={size / 2} cy={size / 2} r={radius} strokeWidth={strokeWidth} />
        <circle
          className={styles.fill}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children ? <div className={styles.centre}>{children}</div> : null}
    </div>
  );
}
