import { Skeleton } from '@/components/ui/Skeleton';
import styles from './StorySkeleton.module.css';

interface StorySkeletonProps {
  /** Read out while the story loads; the shapes themselves are hidden from assistive tech. */
  label: string;
}

/** The story while its passages load: the dark stage, a glass panel and the bottom bar's two pills. */
export function StorySkeleton({ label }: StorySkeletonProps) {
  return (
    <div className={styles.stage} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.panel} aria-hidden="true">
        <Skeleton shape="text" width="14ch" />
        <Skeleton className={styles.title} />
        <Skeleton shape="text" width="100%" />
        <Skeleton shape="text" width="92%" />
        <Skeleton shape="text" width="64%" />
      </div>
      <div className={styles.bar} aria-hidden="true">
        <Skeleton shape="pill" width={96} height={44} />
        <Skeleton shape="pill" width={96} height={44} />
      </div>
    </div>
  );
}
