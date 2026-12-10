import type { CSSProperties } from 'react';
import styles from './OverviewCard.module.css';
import week from './WeekCard.module.css';

interface WeekDay {
  letter: string;
  /** Surahs read that day; the bar and the number above it. */
  count: number;
  /** 0 to 1 of the busiest day. */
  ratio: number;
  today: boolean;
}

interface WeekCardProps {
  heading: string;
  line: string;
  /** The chart read out, one value per day. */
  ariaLabel: string;
  days: readonly WeekDay[];
}

/** This week (board §5): a bar a day, the reader's own days. */
export function WeekCard({ heading, line, ariaLabel, days }: WeekCardProps) {
  return (
    <article className={week.card} aria-labelledby="pf-wk">
      <h2 id="pf-wk" className={styles.heading}>
        {heading}
      </h2>
      <p className={week.line}>{line}</p>
      <div role="img" aria-label={ariaLabel} className={week.chart}>
        {days.map((day, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: seven fixed days that never reorder; letters repeat.
          <span key={index} className={[week.day, day.today ? week.today : ''].filter(Boolean).join(' ')}>
            <span className={week.value}>{day.count > 0 ? day.count : ''}</span>
            <span
              className={[week.bar, day.count === 0 ? week.empty : ''].filter(Boolean).join(' ')}
              style={{ '--ratio': day.ratio } as CSSProperties}
            />
            <span className={week.letter}>{day.letter}</span>
          </span>
        ))}
      </div>
    </article>
  );
}
