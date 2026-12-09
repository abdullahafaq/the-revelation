import type { ReactNode } from 'react';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { HeadText } from '@/lib/journey/road-model';
import type { JourneyCopy } from '@/lib/journey/types';
import { fill } from '@/lib/text/template';
import styles from './ChapterPanel.module.css';

interface ChapterPanelProps {
  /** The chapters, or the juz road's stretches. */
  heads: readonly HeadText[];
  /** Per-group progress, or null until it's known: counts hold their place hidden (ruling R2). */
  progress: readonly ProgressGroup[] | null;
  /** The group in view. */
  current: number;
  onPick: (index: number) => void;
  /** The list's name: the chapters, or juz 1 to 30 in six stretches. */
  label: string;
  t: JourneyCopy['journey'];
  /** The same list inside the mobile chapter sheet: always open, taller rows, no scroller of its own. */
  inSheet?: boolean;
  /** Above the list (the Revelation | Mushaf switch); shown in the rail only once it opens. */
  top?: ReactNode;
}

// The name starts with the title as shown (WCAG 2.5.3), then the progress the row draws.
function rowName(title: string, g: ProgressGroup | undefined, on: boolean, t: JourneyCopy['journey']) {
  const state = g
    ? fill(t.rowAria, { title, read: g.read, total: g.total }) +
      (g.done ? t.rowAriaFinished : g.read > 0 ? t.rowAriaInProgress : t.rowAriaNotStarted)
    : title;
  return state + (on ? t.rowAriaOnScreen : '');
}

/**
 * The glass chapter list at the left: 248 px from 1200 px, else a 48 px rail that opens on hover or
 * focus. Below 768 px the chapter chip's sheet shows the same list.
 */
export function ChapterPanel({
  heads,
  progress,
  current,
  onPick,
  label,
  t,
  inSheet = false,
  top,
}: ChapterPanelProps) {
  return (
    <nav className={inSheet ? styles.sheet : styles.panel} aria-label={label}>
      {top ? <div className={`${styles.top} ${styles.full}`}>{top}</div> : null}
      {/* The wheel scrolls this list, not the road, while the list can scroll. */}
      <div className={inSheet ? undefined : styles.scroll} data-journey-scroll={inSheet ? undefined : ''}>
        {heads.map((h, i) => {
          const g = progress?.[i];
          const on = i === current;
          const { total } = h;
          return (
            <button
              key={h.id}
              type="button"
              className={on ? `${styles.row} ${styles.on}` : styles.row}
              aria-current={on ? 'true' : undefined}
              onClick={() => onPick(i)}
            >
              <span className={styles.n} aria-hidden="true">
                {h.id}
              </span>
              <span className={`${styles.title} ${styles.full}`} aria-hidden="true">
                {h.row}
              </span>
              <span className="visually-hidden">{rowName(h.row, g, on, t)}</span>
              {g?.done ? (
                <span className={`${styles.done} ${styles.full}`} aria-hidden="true">
                  {t.rowDone}
                </span>
              ) : (
                <span
                  className={
                    g ? `${styles.count} ${styles.full}` : `${styles.count} ${styles.full} ${styles.pending}`
                  }
                  aria-hidden="true"
                >
                  {fill(t.rowCount, { read: g?.read ?? total, total })}
                </span>
              )}
              {on ? (
                <span className={`${styles.track} ${styles.full}`} aria-hidden="true">
                  <span className={styles.fill} style={{ width: `${g?.pct ?? 0}%` }} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
