import { type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref, useRef } from 'react';
import type { StripLabel } from '@/lib/journey/strip';
import styles from './OverviewStrip.module.css';

interface StripMark {
  /** Place along the strip, 0–1. */
  at: number;
}

interface OverviewStripProps {
  /** One tick per chapter start; `on` is the chapter in view. */
  ticks: readonly (StripMark & { on: boolean })[];
  labels: readonly StripLabel[];
  /** How far the reader has come, 0–1, or null until progress is known. */
  reached: number | null;
  label: string;
  valueText: string;
  /** The window over the part of the road in view; the page moves it without re-rendering. */
  windowRef: Ref<HTMLDivElement>;
  /** Move the view to a point of the strip (0–1): gliding on a press, following on a drag. */
  onSeek: (at: number, glide: boolean) => void;
  /** ←/→ move the view half a view either way. */
  onStep: (direction: 1 | -1) => void;
}

const pct = (at: number) => `${(at * 100).toFixed(2)}%`;
const ALIGN = {
  start: styles.label,
  middle: `${styles.label} ${styles.middle}`,
  end: `${styles.label} ${styles.end}`,
};

/**
 * The whole road from 610 to 632 under the view, with the part on screen as a window. Press to
 * glide there, drag to scrub, ←/→ to step.
 */
export function OverviewStrip({
  ticks,
  labels,
  reached,
  label,
  valueText,
  windowRef,
  onSeek,
  onStep,
}: OverviewStripProps) {
  const now = Math.round((reached ?? 0) * 100);
  const railRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);

  // The strip maps across the rail, which sits inside the slider's rounded ends.
  const at = (clientX: number) => {
    const r = railRef.current?.getBoundingClientRect();
    return r ? (clientX - r.left) / Math.max(1, r.width) : 0;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragging.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.dragging = '';
    onSeek(at(e.clientX), true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current === e.pointerId && e.buttons) onSeek(at(e.clientX), false);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== e.pointerId) return;
    dragging.current = null;
    delete e.currentTarget.dataset.dragging;
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    e.stopPropagation();
    onStep(e.key === 'ArrowRight' ? 1 : -1);
  };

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
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        <div ref={railRef} className={styles.rail}>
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
