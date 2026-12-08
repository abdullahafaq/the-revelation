'use client';

import type { KeyboardEvent } from 'react';
import styles from './ReaderSegmented.module.css';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface ReaderSegmentedProps<T extends string> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange(value: T): void;
  /** Fill the width (Aa panel rows) instead of fitting the labels (the bar). */
  stretch?: boolean;
}

/** The reader's two-way switch (mode, theme, Arabic/Translation) in the reader's own palette. */
export function ReaderSegmented<T extends string>({
  label,
  options,
  value,
  onChange,
  stretch,
}: ReaderSegmentedProps<T>) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const at = options.findIndex((o) => o.value === value);
    const next = options[(at + step + options.length) % options.length];
    if (!next) return;
    onChange(next.value);
    event.currentTarget.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={styles.group}
      data-stretch={stretch || undefined}
      onKeyDown={move}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: styled pills with a roving tabindex, as components/ui/SegmentedControl.
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-value={option.value}
            className={styles.option}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
