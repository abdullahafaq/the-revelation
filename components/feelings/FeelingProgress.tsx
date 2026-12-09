'use client';

import { fill } from '@/lib/text/template';
import styles from './FeelingProgress.module.css';
import { useFeelingSession } from './FeelingSession';

/** "2 of 4" and a thin gold bar, on the painting (Comfort board). */
export function FeelingProgress() {
  const { index, cards, t } = useFeelingSession();
  const n = index + 1;
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label={t.feelings.progressAria}
      aria-valuetext={fill(t.feelings.stepAria, { n, total: cards.length })}
      aria-valuemin={1}
      aria-valuemax={cards.length}
      aria-valuenow={n}
    >
      <span className={styles.count}>{fill(t.feelings.stepCount, { n, total: cards.length })}</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.fill} style={{ transform: `scaleX(${n / cards.length})` }} />
      </span>
    </div>
  );
}
