import type { ProgressGroup } from '@/lib/journey/progress';
import type { JourneyChapter, JourneyCopy } from '@/lib/journey/types';
import { fill } from '@/lib/text/template';
import styles from './ChapterPanel.module.css';

interface ChapterPanelProps {
  chapters: readonly JourneyChapter[];
  /** Per-chapter progress, or null until it's known: counts hold their place hidden (ruling R2). */
  progress: readonly ProgressGroup[] | null;
  /** The chapter in view. */
  current: number;
  onPick: (index: number) => void;
  t: JourneyCopy['journey'];
}

// The name starts with the title as shown (WCAG 2.5.3), then the progress the row draws.
function rowName(title: string, g: ProgressGroup | undefined, on: boolean, t: JourneyCopy['journey']) {
  const state = g
    ? fill(t.rowAria, { title, read: g.read, total: g.total }) +
      (g.done ? t.rowAriaFinished : g.read > 0 ? t.rowAriaInProgress : t.rowAriaNotStarted)
    : title;
  return state + (on ? t.rowAriaOnScreen : '');
}

/** The glass chapter list at the left: 248 px from 1200 px, else a 48 px rail that opens on hover or focus. */
export function ChapterPanel({ chapters, progress, current, onPick, t }: ChapterPanelProps) {
  return (
    <nav className={styles.panel} aria-label={t.chaptersListAria}>
      {/* The wheel scrolls this list, not the road, while the list can scroll. */}
      <div className={styles.scroll} data-journey-scroll="">
        {chapters.map((c, i) => {
          const g = progress?.[i];
          const on = i === current;
          const total = c.surahs.length;
          return (
            <button
              key={c.id}
              type="button"
              className={on ? `${styles.row} ${styles.on}` : styles.row}
              aria-current={on ? 'true' : undefined}
              onClick={() => onPick(i)}
            >
              <span className={styles.n} aria-hidden="true">
                {c.id}
              </span>
              <span className={`${styles.title} ${styles.full}`} aria-hidden="true">
                {c.short ?? c.title}
              </span>
              <span className="visually-hidden">{rowName(c.short ?? c.title, g, on, t)}</span>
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
