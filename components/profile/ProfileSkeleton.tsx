import { PaintedHero } from '@/components/layout/PaintedHero';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProfileBadge } from './ProfileBadge';
import hero from './ProfileHero.module.css';
import { ProfileHeroGhost } from './ProfileHeroGhost';
import overview from './ProfileOverview.module.css';
import styles from './ProfileSkeleton.module.css';

interface ProfileSkeletonProps {
  imageKey: string;
  badgeLabel: string;
  loadingLabel: string;
}

const STAT_SLOTS = ['one', 'two', 'three', 'four'];
const TAB_SLOTS = ['overview', 'journal', 'bookmarks', 'settings'];

/** The Overview's cards as blocks of their own size, so the page doesn't jump when they arrive. */
export function OverviewSkeleton() {
  return (
    <div className={overview.grid} aria-hidden="true">
      <Skeleton className={styles.road} />
      {STAT_SLOTS.map((slot) => (
        <Skeleton key={slot} className={styles.stat} />
      ))}
      <Skeleton className={styles.year} />
      <Skeleton className={styles.chapters} />
      <Skeleton className={styles.week} />
      <Skeleton className={styles.reflection} />
    </div>
  );
}

/** The page as it will be (hero, tabs, the Overview), under the shimmer until the real one arrives. */
export function ProfileSkeleton({ imageKey, badgeLabel, loadingLabel }: ProfileSkeletonProps) {
  return (
    <div role="status" aria-busy="true">
      <span className="visually-hidden">{loadingLabel}</span>
      <PaintedHero imageKey={imageKey} size="short" priority>
        <div className={hero.row}>
          <ProfileBadge label={badgeLabel} initial={null} />
          <ProfileHeroGhost />
        </div>
      </PaintedHero>
      <div className={styles.tabs} aria-hidden="true">
        {TAB_SLOTS.map((slot) => (
          <Skeleton key={slot} shape="pill" width="var(--profile-skeleton-tab-w)" height="var(--tap)" />
        ))}
      </div>
      <div className={styles.page}>
        <OverviewSkeleton />
      </div>
    </div>
  );
}
