import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { JourneyView } from '@/lib/today/view';
import styles from './JourneyCard.module.css';
import { Kicker } from './Kicker';
import { MiniRoad } from './MiniRoad';
import { TodayCard } from './TodayCard';

/** The Journey road card (board §2), linking to /journey. `null` while progress loads. */
export function JourneyCard({ view, index }: { view: JourneyView | null; index: number }) {
  if (!view) {
    return (
      <TodayCard index={index} className={styles.card}>
        <Skeleton width="40%" height={13} shape="text" />
        <Skeleton height={92} />
        <Skeleton width="60%" height={19} shape="text" />
        <Skeleton width="80%" height={14} shape="text" />
      </TodayCard>
    );
  }
  return (
    <TodayCard labelledBy="jy-h" index={index} className={styles.card}>
      <Kicker id="jy-h" heading>
        {view.kicker}
      </Kicker>
      <MiniRoad stops={view.road} image={view.image} dense={view.dense} />
      <p className={styles.line}>{view.line}</p>
      <p className={styles.meta}>{view.meta}</p>
      <Button variant="link" href={view.href} className={styles.go} iconEnd={<Icon name="arrow" size={16} />}>
        {view.link}
      </Button>
    </TodayCard>
  );
}
