import type { CSSProperties } from 'react';
import {
  HIJRAH,
  MAKKAH_PERCENT,
  momentYear,
  REVELATION_END,
  REVELATION_START,
  timelinePercent,
} from '@/lib/reader/revelation-timeline';
import type { ReaderCopy } from '@/lib/reader/types';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import styles from './RevelationTimeline.module.css';

interface RevelationTimelineProps {
  t: ReaderCopy['surah'];
  /** The moment's year as written (`~617`); without one the surah's era is lit instead of a point. */
  year: string;
  stage: string;
  place: 'makkah' | 'madinah';
  /** 1-based place in the order of revelation. */
  revealed: number;
}

/**
 * Where the surah falls in the 23 years: Makkah and Madinah either side of the Hijrah, with the
 * surah's year marked. It answers "when" at a glance, which a map of two cities never did.
 */
export function RevelationTimeline({ t, year, stage, place, revealed }: RevelationTimelineProps) {
  const at = momentYear(year);
  const when =
    at === null
      ? fill(t.momentTimelineWhenStage, { stage })
      : fill(t.momentTimelineWhenYear, { year, stage });
  const nth = ordinal(revealed);
  return (
    <figure
      className={styles.timeline}
      aria-label={fill(t.momentTimelineAria, { when, ordinal: nth })}
      style={{ '--hijrah': `${MAKKAH_PERCENT}%` } as CSSProperties}
    >
      <div className={styles.eras} aria-hidden="true">
        <span data-on={place === 'makkah' || undefined}>{t.placeMakkah}</span>
        <span data-on={place === 'madinah' || undefined}>{t.placeMadinah}</span>
      </div>
      <div className={styles.track} aria-hidden="true">
        <span className={styles.segment} data-era="makkah" data-on={place === 'makkah' || undefined} />
        <span className={styles.segment} data-era="madinah" data-on={place === 'madinah' || undefined} />
        <span className={styles.hijrah} />
        {at === null ? null : (
          <span className={styles.marker} style={{ left: `${timelinePercent(at)}%` }}>
            <span className={styles.markerLabel}>{year}</span>
          </span>
        )}
      </div>
      <div className={styles.years} aria-hidden="true">
        <span>{REVELATION_START}</span>
        <span className={styles.hijrahYear}>
          {HIJRAH} · {t.momentTimelineHijrah}
        </span>
        <span>{REVELATION_END}</span>
      </div>
      <figcaption className={styles.caption} aria-hidden="true">
        {fill(t.momentTimelineCaption, { stage, ordinal: nth })}
      </figcaption>
    </figure>
  );
}
