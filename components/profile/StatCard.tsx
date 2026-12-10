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
}

// The ring's circle: r 16 in a 40 box, so its length is 2 pi r, as the board's 100.5 dash.
const RING_LENGTH = 100.5;

/** One of the Overview's four stats (board §3): a label, the number, a line, and its progress. */
export function StatCard({ label, value, of, line, percent, ring }: StatCardProps) {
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
            <circle
              className={styles.ringFill}
              cx="20"
              cy="20"
              r="16"
              strokeDasharray={`${((ring / 100) * RING_LENGTH).toFixed(1)} ${RING_LENGTH}`}
            />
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
