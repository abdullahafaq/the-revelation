import type { FeelingSummary } from '@/lib/feelings/types';
import styles from './FeelingsGrid.module.css';
import { FeelingsNote } from './FeelingsNote';
import { FeelingTile } from './FeelingTile';

interface FeelingsGridProps {
  feelings: readonly FeelingSummary[];
  copy: { gridAria: string; cardAria: string; note: string; reportLabel: string };
  reportHref: string;
}

/** The feelings, rising out of the painting (Comfort board): five across at 1440, two at 390. */
export function FeelingsGrid({ feelings, copy, reportHref }: FeelingsGridProps) {
  return (
    <div className={styles.body}>
      <ul className={styles.grid} aria-label={copy.gridAria}>
        {feelings.map((feeling, i) => (
          <li key={feeling.slug}>
            <FeelingTile feeling={feeling} index={i} ariaTemplate={copy.cardAria} />
          </li>
        ))}
      </ul>
      <FeelingsNote text={copy.note} reportLabel={copy.reportLabel} reportHref={reportHref} />
    </div>
  );
}
