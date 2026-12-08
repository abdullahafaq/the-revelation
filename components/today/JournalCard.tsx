import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { JournalView } from '@/lib/today/view';
import styles from './JournalCard.module.css';
import { TodayCard } from './TodayCard';

interface JournalCardProps {
  view: JournalView | null;
  heading: string;
  empty: string;
  button: string;
}

/** From your journal (board §6): the latest note, or an invitation to write one. */
export function JournalCard({ view, heading, empty, button }: JournalCardProps) {
  return (
    <TodayCard labelledBy={view ? 'jr-h' : undefined} index={6} className={styles.card}>
      <h2 id="jr-h" className={styles.heading}>
        {heading}
      </h2>
      {!view ? (
        <>
          <Skeleton width="40%" height={14} shape="text" />
          <Skeleton width="90%" height={56} />
        </>
      ) : view.note ? (
        <>
          <p className={styles.meta}>{view.note.meta}</p>
          <blockquote className={styles.quote}>{view.note.text}</blockquote>
        </>
      ) : (
        <p className={styles.empty}>{empty}</p>
      )}
      {view ? <p className={styles.prompt}>{view.prompt}</p> : null}
      <div className={styles.foot}>
        {view ? (
          <Button variant="glass" href={view.href}>
            {button}
          </Button>
        ) : (
          <Skeleton width={180} height={46} shape="pill" />
        )}
        {view ? <p className={styles.privacy}>{view.privacy}</p> : null}
      </div>
    </TodayCard>
  );
}
