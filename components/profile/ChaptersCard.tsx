import chapters from './ChaptersCard.module.css';
import styles from './OverviewCard.module.css';

interface ChapterRow {
  number: number;
  title: string;
  /** "3/12". */
  count: string;
  /** 0 to 100. */
  percent: number;
  /** The whole row read out: "Chapter 2, Early Makkah: 3 of 12 read". */
  aria: string;
  current: boolean;
  started: boolean;
  done: boolean;
}

interface ChaptersCardProps {
  heading: string;
  rows: readonly ChapterRow[];
  /** The Makkan and Madani balance, or what it will say once something is read. */
  note: string;
}

/** The chapters of the road with how much of each is read (board §5). */
export function ChaptersCard({ heading, rows, note }: ChaptersCardProps) {
  return (
    <article className={chapters.card} aria-labelledby="pf-ch">
      <h2 id="pf-ch" className={styles.heading}>
        {heading}
      </h2>
      <ol className={chapters.list}>
        {rows.map((row) => (
          <li
            key={row.number}
            aria-label={row.aria}
            className={[
              chapters.row,
              row.current ? chapters.current : '',
              row.started ? chapters.started : '',
              row.done ? chapters.done : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={chapters.number}>{row.number}</span>
            <span className={chapters.title}>{row.title}</span>
            <span className={chapters.bar} aria-hidden="true">
              <span className={chapters.fill} style={{ width: `${row.percent.toFixed(1)}%` }} />
            </span>
            <span className={chapters.count}>{row.count}</span>
          </li>
        ))}
      </ol>
      <p className={chapters.note}>{note}</p>
    </article>
  );
}
