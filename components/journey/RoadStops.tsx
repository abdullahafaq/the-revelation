import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { RoadLayout } from '@/lib/journey/layout-types';
import type { JourneyProgress } from '@/lib/journey/progress';
import type { JourneyCopy, JourneySurah } from '@/lib/journey/types';
import { fill } from '@/lib/text/template';
import styles from './RoadStops.module.css';

interface RoadStopsProps {
  layout: RoadLayout;
  surahs: readonly JourneySurah[];
  /** Null until the reader's progress is known: no stop is read or current before then. */
  progress: JourneyProgress | null;
  t: JourneyCopy['journey'];
}

function stopAria(s: JourneySurah, read: boolean, current: boolean, t: JourneyCopy['journey']): string {
  return (
    fill(t.stopAria, { n: s.number, surah: s.name, meaning: s.meaning }) +
    (read ? t.stopAriaRead : current ? t.stopAriaUpNext : '') +
    (s.hasStory ? t.stopAriaHasStory : '')
  );
}

/**
 * The road's stops with their labels. A roving tabindex keeps the road one tab stop: only the
 * current stop (else the first) is in the tab order.
 */
export function RoadStops({ layout, surahs, progress, t }: RoadStopsProps) {
  const current = progress?.current ?? null;
  const tabbable = current ?? layout.stops[0]?.id;
  const tag = progress?.tag === 'tonight' ? t.tagTonight : t.tagUpNext;
  return layout.stops.map((stop, i) => {
    const s = surahs[stop.id - 1];
    const label = layout.labels[i];
    if (!s || !label) return null;
    const read = progress?.isRead(stop.id) ?? false;
    const isCurrent = stop.id === current;
    const state = read ? styles.read : isCurrent ? styles.current : '';
    const place: CSSProperties = { left: stop.x, top: stop.y };
    const labelPlace: CSSProperties = { top: label.offset };
    return (
      <div key={stop.id} className={`${styles.stop} ${state}`} style={place}>
        {isCurrent ? <span className={styles.glow} aria-hidden="true" /> : null}
        <button
          type="button"
          id={`jstop-${stop.id}`}
          className={styles.button}
          aria-label={stopAria(s, read, isCurrent, t)}
          tabIndex={stop.id === tabbable ? 0 : -1}
        >
          <span className={styles.dot} aria-hidden="true">
            {read ? <Icon name="check" size={14} className={styles.check} /> : stop.id}
          </span>
        </button>
        <span
          className={label.side === 'above' ? `${styles.label} ${styles.above}` : styles.label}
          style={labelPlace}
          aria-hidden="true"
        >
          <span className={styles.row}>
            {s.hasStory ? <Icon name="verbatim" size={12} className={styles.book} /> : null}
            <span className={styles.name}>{s.name}</span>
            <span lang="ar" dir="rtl" className={styles.arabic}>
              {s.nameArabic}
            </span>
            {isCurrent && progress?.tag ? <span className={styles.tag}>{tag}</span> : null}
          </span>
        </span>
      </div>
    );
  });
}
