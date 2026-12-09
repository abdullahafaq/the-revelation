import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { FeelingSummary } from '@/lib/feelings/types';
import { fill } from '@/lib/text/template';
import styles from './FeelingTile.module.css';

/** Longer labels (Overwhelmed) take the board's smaller size so they stay on one line. */
const LONG_LABEL = 8;

interface FeelingTileProps {
  feeling: FeelingSummary;
  /** Position in the grid, for the staggered entrance (capped by the CSS). */
  index: number;
  /** `feelings.feelingCardAria`. */
  ariaTemplate: string;
}

/** One feeling in the grid (Comfort board): its name, the Arabic word for it, and a line under both. */
export function FeelingTile({ feeling, index, ariaTemplate }: FeelingTileProps) {
  return (
    <Link
      href={`/feelings/${feeling.slug}`}
      className={styles.tile}
      style={{ '--i': Math.min(index, 14) } as CSSProperties}
      aria-label={fill(ariaTemplate, { feeling: feeling.label, line: feeling.line })}
    >
      <span className={styles.top}>
        <span className={styles.label} data-long={feeling.label.length > LONG_LABEL || undefined}>
          {feeling.label}
        </span>
        <span lang="ar" dir="rtl" aria-hidden="true" className={styles.arabic}>
          {feeling.arabic}
        </span>
      </span>
      <span className={styles.line}>{feeling.line}</span>
    </Link>
  );
}
