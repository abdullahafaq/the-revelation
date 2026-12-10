'use client';

import type { KeyboardEvent } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { GOAL_MONTHS_MAX, GOAL_MONTHS_MIN } from '@/lib/goals/qf-goal';
import { stepMonths } from '@/lib/profile/goal-flow';
import { fill } from '@/lib/text/template';
import styles from './MonthsStepper.module.css';

interface MonthsStepperCopy {
  label: string;
  value: string;
  valueOne: string;
  less: string;
  more: string;
}

interface MonthsStepperProps {
  months: number;
  onChange(months: number): void;
  copy: MonthsStepperCopy;
}

const KEY_STEP: Readonly<Record<string, 1 | -1>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
};

/**
 * "In N months": one month less or more, 1 to 24. The ends are aria-disabled rather than disabled,
 * so the focus stays on the button a reader stepped to the end with.
 */
export function MonthsStepper({ months, onChange, copy }: MonthsStepperProps) {
  const step = (by: 1 | -1) => {
    const next = stepMonths(months, by);
    if (next !== months) onChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    const by = KEY_STEP[event.key];
    if (by === undefined) return;
    event.preventDefault();
    step(by);
  };

  return (
    <fieldset aria-label={copy.label} className={styles.stepper} onKeyDown={onKeyDown}>
      <IconButton
        icon="minus"
        label={copy.less}
        aria-disabled={months <= GOAL_MONTHS_MIN}
        className={styles.button}
        onClick={() => step(-1)}
      />
      <span className={styles.value} aria-live="polite">
        {months === 1 ? copy.valueOne : fill(copy.value, { n: months })}
      </span>
      <IconButton
        icon="plus"
        label={copy.more}
        aria-disabled={months >= GOAL_MONTHS_MAX}
        className={styles.button}
        onClick={() => step(1)}
      />
    </fieldset>
  );
}
