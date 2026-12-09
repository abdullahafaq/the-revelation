import type { CSSProperties, Ref } from 'react';
import styles from './OverviewStrip.module.css';

interface StripMark {
  /** Place along the strip, 0–1. */
  at: number;
}

interface OverviewStripProps {
  /** One tick per chapter start; `on` is the chapter in view. */
  ticks: readonly (StripMark & { on: boolean })[];
  labels: readonly (StripMark & { text: string; align: 'start' | 'middle' | 'end' })[];
  /** How far the reader has come, 0–1, or null until progress is known. */
  reached: number | null;
  label: string;
  valueText: string;
  /** The window over the part of the road in view; the page moves it without re-rendering. */
  windowRef: Ref<HTMLDivElement>;
}

const pct = (at: number) => `${(at * 100).toFixed(2)}%`;
const ALIGN = {
  start: styles.label,
  middle: `${styles.label} ${styles.middle}`,
  end: `${styles.label} ${styles.end}`,
};

/** The whole road from 610 to 632 under the view, with the part on screen as a window. */
export function OverviewStrip({ ticks, labels, reached, label, valueText, windowRef }: OverviewStripProps) {
  const now = Math.round((reached ?? 0) * 100);
  return (
    <div className={styles.strip}>
      <div
        className={styles.slider}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={valueText}
      >
        <div className={styles.rail}>
          <div className={styles.line} aria-hidden="true" />
          <div className={styles.reached} style={{ width: pct(reached ?? 0) }} aria-hidden="true" />
          {ticks.map((tick) => (
            <span
              key={tick.at}
              className={tick.on ? `${styles.tick} ${styles.on}` : styles.tick}
              style={{ left: pct(tick.at) }}
              aria-hidden="true"
            />
          ))}
          <div ref={windowRef} className={styles.window} aria-hidden="true" />
        </div>
      </div>
      {labels.map((l) => (
        <span
          key={l.text}
          className={ALIGN[l.align]}
          style={{ '--at': l.at } as CSSProperties}
          aria-hidden="true"
        >
          {l.text}
        </span>
      ))}
    </div>
  );
}
