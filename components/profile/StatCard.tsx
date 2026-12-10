import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import styles from './StatCard.module.css';

interface StatCardProps {
  label: string;
  value: string;
  /** The "of 114" beside the number. */
  of?: string;
  line: string;
  /** 0 to 100: the thin bar under the line; left out when there is nothing to measure against. */
  percent?: number;
  /** 0 to 100: draws the ring beside the number. */
  ring?: number;
  /**
   * The number's read is still on its way (a shimmer in its place), or it failed: then `line` says
   * so and a retry sits under it, with no number.
   */
  pending?: 'loading' | { retryLabel: string; onRetry(): void } | undefined;
}

// The ring's circle: r 16 in a 40 box, so its length is 2 pi r, as the board's 100.5 dash.
const RING_LENGTH = 100.5;

/** One of the Overview's four stats (board §3): a label, the number, a line, and its progress. */
export function StatCard({ label, value, of, line, percent, ring, pending }: StatCardProps) {
  if (pending !== undefined) {
    return (
      <article className={styles.card} aria-busy={pending === 'loading' || undefined}>
        <span className={styles.label}>{label}</span>
        {pending === 'loading' ? (
          <>
            <Skeleton shape="text" className={styles.numberSkeleton} />
            <span className={styles.line}>{line}</span>
          </>
        ) : (
          <>
            <span className={styles.line}>{line}</span>
            <Button variant="link" className={styles.retry} onClick={pending.onRetry}>
              {pending.retryLabel}
            </Button>
          </>
        )}
      </article>
    );
  }
  return (
    <article className={styles.card}>
      <span className={styles.label}>{label}</span>
      <span className={styles.figure}>
        <span className={styles.value}>
          <span className={styles.number}>{value}</span>
          {of ? <span className={styles.of}>{of}</span> : null}
        </span>
        {ring !== undefined ? (
          <svg aria-hidden="true" className={styles.ring} viewBox="0 0 40 40">
            <circle className={styles.ringTrack} cx="20" cy="20" r="16" />
            {/* At nothing read a zero-length dash would still draw its round cap as a gold dot. */}
            {ring > 0 ? (
              <circle
                className={styles.ringFill}
                cx="20"
                cy="20"
                r="16"
                strokeDasharray={`${((ring / 100) * RING_LENGTH).toFixed(1)} ${RING_LENGTH}`}
              />
            ) : null}
          </svg>
        ) : null}
      </span>
      <span className={styles.line}>{line}</span>
      {percent !== undefined ? (
        <span className={styles.bar} aria-hidden="true">
          <span className={styles.fill} style={{ width: `${percent.toFixed(1)}%` }} />
        </span>
      ) : null}
    </article>
  );
}
