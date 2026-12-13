'use client';

import { useEffect, useId, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import styles from './NumberField.module.css';

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
}

/** A number with − and + beside it. Typing is free; the value is brought into range on leaving the field. */
export function NumberField({ label, value, min, max, onChange }: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const commit = (next: number) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next) || min));
    setText(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.step}
          disabled={value <= min}
          aria-label={`${label} −`}
          onClick={() => commit(value - 1)}
        >
          <Icon name="minus" size={14} />
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          className={styles.input}
          value={text}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
            setText(digits);
            const n = Number(digits);
            if (n >= min && n <= max && n !== value) onChange(n);
          }}
          onBlur={() => commit(Number(text))}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className={styles.step}
          disabled={value >= max}
          aria-label={`${label} +`}
          onClick={() => commit(value + 1)}
        >
          <Icon name="plus" size={14} />
        </button>
      </div>
    </div>
  );
}
