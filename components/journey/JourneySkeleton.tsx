import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import panel from './ChapterPanel.module.css';
import { JourneyBackdrop } from './JourneyBackdrop';
import header from './JourneyHeader.module.css';
import page from './JourneyPage.module.css';
import styles from './JourneySkeleton.module.css';
import mobileHead from './MobileChapterHead.module.css';
import strip from './OverviewStrip.module.css';

interface JourneySkeletonProps {
  label: string;
  /** How many chapter rows the panel will hold. */
  rows: number;
  /** The mobile road's box, as the page will size it (`estimatedRoadBox`), so the footer starts where it will stay. */
  roadBox: string;
}

/**
 * The journey while its route loads, drawn in the page's own frame (the same classes for the stage,
 * the panel, the header, the first mobile chapter header, the road box and the strip), so the page
 * arriving shifts nothing.
 */
export function JourneySkeleton({ label, rows, roadBox }: JourneySkeletonProps) {
  return (
    <div className={page.stage} role="status" aria-busy="true">
      <div className={page.frame}>
        <span className="visually-hidden">{label}</span>
        <JourneyBackdrop scenes={[]} wanted={[]} active={null} />
        <div className={page.viewport} style={{ '--journey-road-box-h-mobile': roadBox } as CSSProperties}>
          <div className={page.waiting}>
            <Skeleton className={page.bar} />
          </div>
        </div>
        {/* Hidden from 768 px by its own box, whatever order the two stylesheets load in. */}
        <div className={styles.mobileOnly} aria-hidden="true">
          <div className={mobileHead.head}>
            <Skeleton width={72} className={styles.mobileCalligraphy} />
            <Skeleton width={180} height={14} shape="text" />
            <Skeleton width="80%" className={styles.mobileTitle} />
            <Skeleton width="95%" height={18} shape="text" />
            <Skeleton width="70%" height={18} shape="text" />
            <Skeleton width={180} height={14} shape="text" />
          </div>
        </div>
        <div className={header.header} aria-hidden="true">
          <Skeleton width={120} className={styles.calligraphy} />
          <Skeleton width={220} height={14} shape="text" className={styles.kicker} />
          <Skeleton width={320} className={styles.title} />
          <Skeleton width="90%" height={18} shape="text" />
          <Skeleton width="60%" height={18} shape="text" />
          <Skeleton width={200} height={14} shape="text" className={styles.progress} />
        </div>
        <div className={panel.panel} aria-hidden="true">
          <div className={panel.scroll}>
            {Array.from({ length: rows }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows that never reorder.
              <div key={i} className={panel.row}>
                <Skeleton width={12} height={12} shape="text" />
                <Skeleton width={140} height={14} shape="text" className={panel.full} />
              </div>
            ))}
          </div>
        </div>
        <div className={strip.strip} aria-hidden="true">
          <div className={strip.slider}>
            <div className={strip.rail}>
              <div className={strip.line} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
