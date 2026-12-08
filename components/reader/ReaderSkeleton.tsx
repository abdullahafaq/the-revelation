import { Skeleton } from '@/components/ui/Skeleton';
import styles from './ReaderSkeleton.module.css';

/** Verse-row shapes: an Arabic line (right) over a translation line, as in D-Surah-Partial. */
const ROWS = [
  { arabic: '88%', translation: '70%' },
  { arabic: '72%', translation: '58%' },
  { arabic: '60%', translation: '66%' },
];

export function VerseSkeletons() {
  return (
    <>
      {ROWS.map((row) => (
        <div key={row.arabic} className={styles.row} aria-hidden="true">
          <Skeleton width={row.arabic} height={22} className={styles.arabic} />
          <Skeleton width={row.translation} height={12} />
        </div>
      ))}
    </>
  );
}

/** The surah route's loading shape: the painted intro's text block, then three verse rows. */
export function ReaderSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero}>
        <Skeleton width={160} height={56} />
        <Skeleton width="min(420px, 80%)" height={30} />
        <Skeleton width="min(520px, 90%)" height={14} />
      </div>
      <div className={styles.list}>
        <VerseSkeletons />
      </div>
    </div>
  );
}
