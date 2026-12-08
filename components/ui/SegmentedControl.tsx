'use client';

import { MotionConfig, motion } from 'motion/react';
import { type KeyboardEvent, useId, useRef } from 'react';
import styles from './SegmentedControl.module.css';

export interface SegmentedOption {
  value: string;
  label: string;
}

export interface SegmentedControlProps {
  label: string;
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  tone?: 'light' | 'art';
}

export function SegmentedControl({ label, options, value, onChange, tone = 'light' }: SegmentedControlProps) {
  const pillId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function move(to: number) {
    const target = options[(to + options.length) % options.length];
    if (!target) return;
    onChange(target.value);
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
        className={[styles.group, tone === 'art' ? styles.art : ''].join(' ')}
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
              tabIndex={selected ? 0 : -1}
              className={[styles.option, selected ? styles.selected : ''].join(' ')}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {selected ? <motion.span layoutId={pillId} className={styles.pill} /> : null}
              <span className={styles.text}>{option.label}</span>
            </button>
          );
        })}
      </div>
    </MotionConfig>
  );
}
