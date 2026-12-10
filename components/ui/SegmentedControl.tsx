'use client';

import { MotionConfig, motion } from 'motion/react';
import { type KeyboardEvent, useId, useRef } from 'react';
import styles from './SegmentedControl.module.css';

interface SegmentedOption {
  value: string;
  label: string;
  /** Shown instead of `label` below 744px (e.g. "Revelation" for "Revelation order"). */
  shortLabel?: string;
}

export interface SegmentedControlProps {
  label: string;
  options: SegmentedOption[];
  /** Null checks no option (a choice not made yet); the first option then takes the focus. */
  value: string | null;
  onChange: (value: string) => void;
  tone?: 'light' | 'art';
  /**
   * The board's toolbar size (40px options, 15px text), or its settings rows' (34px options, 13px
   * text); `fill` also stretches the options below 744px.
   */
  size?: 'md' | 'toolbar' | 'row';
  fill?: boolean;
  /**
   * `manual`: the arrow keys only move the focus and Space or Enter picks, for options whose pick
   * does more than show something (a save, a confirm). `auto` (the default) picks as the focus moves.
   */
  activation?: 'auto' | 'manual';
}

export function SegmentedControl({
  label,
  options,
  value,
  onChange,
  tone = 'light',
  size = 'md',
  fill = false,
  activation = 'auto',
}: SegmentedControlProps) {
  const pillId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const checkedIndex = options.findIndex((option) => option.value === value);
  const selectedIndex = value === null ? -1 : Math.max(0, checkedIndex);
  const focusIndex = Math.max(0, selectedIndex);

  function move(to: number) {
    const target = options[(to + options.length) % options.length];
    if (!target) return;
    if (activation === 'auto') onChange(target.value);
    refs.current[(to + options.length) % options.length]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: options.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    move(next);
  }

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.35, bounce: 0 }}>
      <div
        role="radiogroup"
        aria-label={label}
        className={[
          styles.group,
          tone === 'art' ? styles.art : '',
          size === 'toolbar' ? styles.toolbar : '',
          size === 'row' ? styles.row : '',
          fill ? styles.fill : '',
        ].join(' ')}
      >
        {options.map((option, index) => {
          const selected = index === selectedIndex;
          return (
            // biome-ignore lint/a11y/useSemanticElements: radios cannot host the sliding pill; roving tabindex is handled here.
            <button
              key={option.value}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={index === focusIndex ? 0 : -1}
              className={[styles.option, selected ? styles.selected : ''].join(' ')}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {selected ? <motion.span layoutId={pillId} className={styles.pill} /> : null}
              {option.shortLabel ? (
                <>
                  <span className={[styles.text, styles.long].join(' ')}>{option.label}</span>
                  <span className={[styles.text, styles.short].join(' ')}>{option.shortLabel}</span>
                </>
              ) : (
                <span className={styles.text}>{option.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </MotionConfig>
  );
}
