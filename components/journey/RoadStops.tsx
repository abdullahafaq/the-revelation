import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { RoadLayout, StopLabel } from '@/lib/journey/layout-types';
import type { JourneyProgress } from '@/lib/journey/progress';
import type { StopText } from '@/lib/journey/road-model';
import type { JourneyCopy } from '@/lib/journey/types';
import styles from './RoadStops.module.css';

interface RoadStopsProps {
  layout: RoadLayout;
  /** What each stop's label says, by stop id: a surah, or a juz. */
  texts: ReadonlyMap<number, StopText>;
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

function stopAria(
  s: StopText,
  read: boolean,
  current: boolean,
  tag: JourneyProgress['tag'],
  t: JourneyCopy['journey'],
): string {
  const state = read
    ? t.stopAriaRead
    : current
      ? tag === 'tonight'
        ? t.juzStopAriaTonight
        : t.stopAriaUpNext
      : '';
  return s.aria + state + s.ariaEnd;
}

/**
 * The road's stops with their labels. A roving tabindex keeps the road one tab stop. Each wrapper
 * carries its index (`data-stop`) for the page's edge fading, which sets `--edge` on it per frame.
 */
export function RoadStops({
  layout,
  texts,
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
    const s = texts.get(stop.id);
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
      <div key={`${layout.mode}-${stop.id}`} className={state} style={place} data-stop={i}>
        {isCurrent ? (
          <span className={breathe ? `${styles.glow} ${styles.breathe}` : styles.glow} aria-hidden="true" />
        ) : null}
        <button
          type="button"
          id={`jstop-${stop.id}`}
          className={styles.button}
          aria-label={stopAria(s, read, isCurrent, progress?.tag ?? null, t)}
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
            {s.book ? <Icon name="verbatim" size={12} className={styles.book} /> : null}
            <span className={styles.name}>{s.name}</span>
            {layout.desk && s.arabic ? (
              <span
                lang="ar"
                dir="rtl"
                className={s.quran ? `${styles.arabic} ${styles.quran}` : styles.arabic}
              >
                {s.arabic}
              </span>
            ) : null}
            {isCurrent && progress?.tag && !isOpen ? <span className={styles.tag}>{tag}</span> : null}
          </span>
          {!layout.desk && s.arabic ? (
            <span
              lang="ar"
              dir="rtl"
              className={s.quran ? `${styles.arLine} ${styles.quran}` : styles.arLine}
            >
              {s.arabic}
            </span>
          ) : null}
          {s.sub ? <span className={styles.sub}>{s.sub}</span> : null}
        </span>
      </div>
    );
  });
}
