import type { CSSProperties, ReactNode } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { copy } from '@/lib/content/copy';
import { heroGeometry } from '@/lib/ui/hero';
import styles from './ReciteSkeleton.module.css';

/** Loading shape for /recite (the title, the round microphone, two cards) and /recite/practise (its title, tabs and cards). */
export function ReciteSkeleton({ page, children }: { page: 'recite' | 'practise'; children?: ReactNode }) {
  const hero = {
    '--hero-d': `${heroGeometry(page, 'desktop').heroHeight}px`,
    '--hero-m': `${heroGeometry(page, 'mobile').heroHeight}px`,
  } as CSSProperties;
  return (
    <div className={styles.page} data-page={page} role="status" aria-busy="true">
      <span className="visually-hidden">{copy('common.loading')}</span>
      <div className={styles.hero} style={hero}>
        {page === 'recite' ? <Skeleton width={160} height={14} shape="text" /> : null}
        <Skeleton className={styles.title} />
        {page === 'recite' ? (
          <Skeleton className={styles.orb} />
        ) : (
          <>
            <Skeleton width={230} height={18} shape="text" />
            <Skeleton className={styles.tabs} />
          </>
        )}
      </div>
      <div className={styles.body}>
        {children ?? (
          <>
            <Skeleton className={styles.block} />
            <Skeleton className={styles.block} />
          </>
        )}
      </div>
    </div>
  );
}
