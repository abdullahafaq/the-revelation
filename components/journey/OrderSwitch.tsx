'use client';

import { type KeyboardEvent, useRef } from 'react';
import type { JourneyMode } from '@/lib/journey/layout-types';
import styles from './OrderSwitch.module.css';

const MODES: readonly JourneyMode[] = ['rev', 'juz'];
// Arrow keys move the choice along the group (wrapping), Home and End to either end.
const STEP: Record<string, (i: number) => number> = {
  ArrowRight: (i) => i + 1,
  ArrowDown: (i) => i + 1,
  ArrowLeft: (i) => i - 1,
  ArrowUp: (i) => i - 1,
  Home: () => 0,
  End: () => MODES.length - 1,
};

interface OrderSwitchProps {
  mode: JourneyMode;
  onPick: (mode: JourneyMode) => void;
  label: string;
  labels: Record<JourneyMode, string>;
  /** The chapter panel's compact switch, or the sheet's taller one (board 183–187, 272–276). */
  size: 'panel' | 'sheet';
}

/**
 * Revelation | Mushaf: which road the page walks. A radio group with one tab stop; the arrow keys
 * pick the other road, as radios do.
 */
export function OrderSwitch({ mode, onPick, label, labels, size }: OrderSwitchProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const to = (step(index) + MODES.length) % MODES.length;
    const next = MODES[to];
    if (!next) return;
    refs.current[to]?.focus();
    if (next !== mode) onPick(next);
  };
  return (
    <div role="radiogroup" aria-label={label} className={`${styles.group} ${styles[size]}`}>
      {MODES.map((m, i) => {
        const on = m === mode;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a styled pill pair; roving tabindex and arrow keys are handled here.
          <button
            key={m}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            className={on ? `${styles.option} ${styles.on}` : styles.option}
            onClick={() => {
              if (!on) onPick(m);
            }}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {labels[m]}
          </button>
        );
      })}
    </div>
  );
}
