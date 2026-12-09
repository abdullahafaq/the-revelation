import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { RoadLayout, StopLabel } from '@/lib/journey/layout-types';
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
  /** The stop in the tab order (roving tabindex). */
  tabbable: number | null;
  /** The stop whose card is showing. */
  open: number | null;
  /** The card's element id, for the open stop's aria-controls. */
  cardId: string;
  /** The current stop's glow breathes once the light has arrived. */
  breathe: boolean;
  onToggle: (id: number) => void;
}

const SIDE: Record<StopLabel['side'], string> = {
  above: styles.above ?? '',
  below: '',
  left: styles.left ?? '',
  right: styles.right ?? '',
};

function stopAria(s: JourneySurah, read: boolean, current: boolean, t: JourneyCopy['journey']): string {
  return (
    fill(t.stopAria, { n: s.number, surah: s.name, meaning: s.meaning }) +
    (read ? t.stopAriaRead : current ? t.stopAriaUpNext : '') +
    (s.hasStory ? t.stopAriaHasStory : '')
  );
}

/**
 * The road's stops with their labels. A roving tabindex keeps the road one tab stop. Each wrapper
 * carries its index (`data-stop`) for the page's edge fading, which sets `--edge` on it per frame.
 */
export function RoadStops({
  layout,
  surahs,
  progress,
  t,
  tabbable,
  open,
  cardId,
  breathe,
  onToggle,
}: RoadStopsProps) {
  const current = progress?.current ?? null;
  const tag = progress?.tag === 'tonight' ? t.tagTonight : t.tagUpNext;
  return layout.stops.map((stop, i) => {
    const s = surahs[stop.id - 1];
    const label = layout.labels[i];
    if (!s || !label) return null;
    const read = progress?.isRead(stop.id) ?? false;
    const isCurrent = stop.id === current;
    const isOpen = stop.id === open;
    const state = [
      styles.stop,
      read ? styles.read : isCurrent ? styles.current : '',
      isOpen ? styles.open : '',
    ]
      .filter(Boolean)
      .join(' ');
    const place: CSSProperties = { left: stop.x, top: stop.y };
    // Desktop labels hang above or below the stop; mobile ones sit beside it, as wide as their room.
    const labelPlace: CSSProperties = layout.desk
      ? { top: label.offset }
      : { maxWidth: `max(var(--journey-label-min-mobile), ${Math.round(label.width)}px)` };
    return (
      <div key={stop.id} className={state} style={place} data-stop={i}>
        {isCurrent ? (
          <span className={breathe ? `${styles.glow} ${styles.breathe}` : styles.glow} aria-hidden="true" />
        ) : null}
        <button
          type="button"
          id={`jstop-${stop.id}`}
          className={styles.button}
          aria-label={stopAria(s, read, isCurrent, t)}
          aria-expanded={isOpen}
          aria-controls={isOpen ? cardId : undefined}
          tabIndex={stop.id === tabbable ? 0 : -1}
          onClick={() => onToggle(stop.id)}
        >
          <span className={styles.dot} aria-hidden="true">
            {read ? <Icon name="check" size={14} className={styles.check} /> : stop.id}
          </span>
        </button>
        <span className={`${styles.label} ${SIDE[label.side]}`} style={labelPlace} aria-hidden="true">
          <span className={styles.row}>
            {s.hasStory ? <Icon name="verbatim" size={12} className={styles.book} /> : null}
            <span className={styles.name}>{s.name}</span>
            {layout.desk ? (
              <span lang="ar" dir="rtl" className={styles.arabic}>
                {s.nameArabic}
              </span>
            ) : null}
            {isCurrent && progress?.tag && !isOpen ? <span className={styles.tag}>{tag}</span> : null}
          </span>
          {layout.desk ? null : (
            <span lang="ar" dir="rtl" className={styles.arLine}>
              {s.nameArabic}
            </span>
          )}
        </span>
      </div>
    );
  });
}
