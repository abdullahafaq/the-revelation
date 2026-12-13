import { Skeleton } from '@/components/ui/Skeleton';
import styles from './DuasSkeleton.module.css';

const PEOPLE = 3;

/** The duas' loading shape: the hero's title, line and switch, then a few people with their cards. */
export function DuasSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero}>
        <Skeleton className={styles.call} />
        <Skeleton className={styles.title} />
        <Skeleton className={styles.lead} shape="text" />
        <Skeleton className={styles.switch} shape="pill" />
      </div>
      <div className={styles.body}>
        {Array.from({ length: PEOPLE }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders with no identity.
          <div key={i} className={styles.person}>
            <Skeleton className={styles.name} />
            <Skeleton className={styles.card} />
          </div>
        ))}
      </div>
    </div>
  );
}
