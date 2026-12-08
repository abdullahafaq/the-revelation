import Link from 'next/link';
import type { GoalProgress } from '@/lib/goals/goal';
import type { Goal } from '@/lib/progress/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './GoalCard.module.css';

/** 2πr for the 44px ring's r = 18 (board goalDash). */
const RING = 113.1;

interface GoalCardProps {
  t: ReaderCopy['surah'];
  goal: Goal;
  progress: GoalProgress;
  adjustHref: string;
}

function lines(t: ReaderCopy['surah'], goal: Goal, p: GoalProgress): [string, string] {
  if (goal.kind === 'juz') return [fill(t.goalJuzDays, { d: p.daysThisWeek ?? 0 }), t.goalJuzSub];
  if (goal.kind === 'months') {
    const status = p.onTrack ? t.goalMonthsOnTrack : t.goalMonthsBehind;
    const left = p.monthsLeft ?? 0;
    const line =
      left === 1
        ? fill(t.goalMonthsLineOne, { status, n: p.read ?? 0 })
        : fill(t.goalMonthsLine, { status, n: p.read ?? 0, left });
    return [line, fill(t.goalMonthsSub, { n: goal.months })];
  }
  return [p.doneToday ? t.goalSurahDone : t.goalSurahPending, t.goalSurahSub];
}

/** The end block's goal card; only shown once the reader has a goal (owner, 8 Dec). */
export function GoalCard({ t, goal, progress, adjustHref }: GoalCardProps) {
  const [line, sub] = lines(t, goal, progress);
  return (
    <div className={styles.card}>
      <svg aria-hidden="true" viewBox="0 0 44 44" className={styles.ring}>
        <circle cx="22" cy="22" r="18" className={styles.track} />
        <circle
          cx="22"
          cy="22"
          r="18"
          className={styles.fill}
          strokeDasharray={`${(progress.ratio * RING).toFixed(1)} ${RING}`}
        />
      </svg>
      <span className={styles.text}>
        <span className={styles.line}>{line}</span>
        <span className={styles.sub}>{sub}</span>
      </span>
      <Link href={adjustHref} className={styles.adjust}>
        {t.adjustGoalLink}
      </Link>
    </div>
  );
}
