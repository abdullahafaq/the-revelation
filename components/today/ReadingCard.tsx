import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { profileHref } from '@/lib/profile/tab';
import type { ReadingView } from '@/lib/today/view';
import { Kicker } from './Kicker';
import styles from './ReadingCard.module.css';
import { TodayCard } from './TodayCard';

interface ReadingCardProps {
  view: ReadingView | null;
  /** Spans both rows beside Continue and Journey; one row when there is no Continue card. */
  tall: boolean;
  storyLabel: string;
  startLabel: string;
  changeGoalLabel: string;
}

/** Today's reading (board §2, the tall bento card). `null` while progress loads: same shape, no text. */
export function ReadingCard({ view, tall, storyLabel, startLabel, changeGoalLabel }: ReadingCardProps) {
  return (
    <TodayCard
      labelledBy={view ? 'rd-h' : undefined}
      index={0}
      className={`${styles.card} ${tall ? styles.tall : ''}`}
    >
      {view ? <Kicker>{view.kicker}</Kicker> : <Skeleton width="55%" height={13} shape="text" />}
      <div className={styles.body}>
        {view ? (
          <>
            <p lang="ar" dir="rtl" aria-hidden="true" className={styles.arabic}>
              {view.arabic}
            </p>
            <h2 id="rd-h" className={styles.title}>
              {view.title}
            </h2>
            <p className={styles.meta}>{view.meta}</p>
            <p className={styles.hook}>{view.hook}</p>
            {view.storyHref ? (
              <Button
                variant="link"
                href={view.storyHref}
                className={styles.story}
                iconEnd={<Icon name="arrow" size={16} />}
              >
                {storyLabel}
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <Skeleton width={120} height={60} />
            <Skeleton width="60%" height={54} />
            <Skeleton width="70%" height={16} shape="text" />
            <Skeleton width="90%" height={44} />
          </>
        )}
      </div>
      <div className={styles.actions}>
        {view ? (
          <>
            <Button href={view.startHref} iconEnd={<Icon name="arrow" size={16} />}>
              {startLabel}
            </Button>
            <Button variant="link" href={profileHref('goal')} className={styles.changeGoal}>
              {changeGoalLabel}
            </Button>
          </>
        ) : (
          <Skeleton width={170} height={48} shape="pill" />
        )}
      </div>
    </TodayCard>
  );
}
