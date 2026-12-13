import { fill } from '@/lib/text/template';
import styles from './PassageProgress.module.css';

/** Up to this many ayahs get a dot each; a longer passage gets one thin bar. */
const MAX_DOTS = 12;

interface PassageProgressProps {
  copy: Record<string, string>;
  /** One entry per ayah of the passage, in order: whether it is finished. */
  finished: readonly boolean[];
  /** The ayah being recited, counted from 1. */
  place: number;
}

/** How far through the passage the reciter is. Dots fill as ayahs are finished; none of them judges. */
export function PassageProgress({ copy, finished, place }: PassageProgressProps) {
  const total = finished.length;
  const done = finished.filter(Boolean).length;
  return (
    <div className={styles.progress}>
      <div className={styles.marks} role="img" aria-label={fill(copy.finishedAria ?? '', { n: done, total })}>
        {total <= MAX_DOTS ? (
          finished.map((is, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the ayahs never change order.
            <span key={i} className={styles.dot} data-done={is || undefined} />
          ))
        ) : (
          <span className={styles.bar}>
            <span className={styles.fill} style={{ transform: `scaleX(${done / total})` }} />
          </span>
        )}
      </div>
      <span className={styles.text}>{fill(copy.barProgress ?? '', { n: place, total })}</span>
    </div>
  );
}
