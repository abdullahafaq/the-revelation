'use client';

import { type KeyboardEvent, type Ref, useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { SLEEP_OPTIONS, type SleepOption } from '@/lib/reader/ambient';
import { sleepLabel } from '@/lib/reader/sleep-label';
import type { ReaderCopy } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { fill } from '@/lib/text/template';
import styles from './AmbientSleep.module.css';

interface AmbientSleepProps {
  t: ReaderCopy['surah'];
  sleep: Ambient['sleep'];
  open: boolean;
  onToggle(): void;
  onClose(): void;
  menuRef: Ref<HTMLElement>;
}

function optionLabel(t: ReaderCopy['surah'], option: SleepOption): string {
  if (option === 'surah') return t.ambientSleepSurah;
  return option === 0 ? t.ambientOff : fill(t.ambientSleepMinutes, { n: option });
}

/** The sleep timer: "Sleep", or the time left while it runs, with its choices in a small menu. */
export function AmbientSleep({ t, sleep, open, onToggle, onClose, menuRef }: AmbientSleepProps) {
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const label = sleep.running ? sleepLabel(t, sleep) : t.ambientSleep;

  useEffect(() => {
    if (!open) return;
    const trigger = button.current;
    list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) trigger?.focus({ preventScroll: true });
      });
    };
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    items[(to + items.length) % items.length]?.focus();
  };

  return (
    <span className={styles.wrap} ref={menuRef}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        data-on={sleep.running || undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={sleep.running ? fill(t.ambientSleepOnAria, { left: label }) : t.ambientSleepAria}
        onClick={onToggle}
      >
        <Icon name="moon" size={16} />
        <span className={styles.label}>{label}</span>
      </button>
      {open ? (
        <div
          ref={list}
          role="menu"
          tabIndex={-1}
          aria-label={t.ambientSleepAria}
          className={styles.menu}
          onKeyDown={onKeyDown}
        >
          {SLEEP_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={option === sleep.option}
              className={styles.option}
              onClick={() => {
                sleep.choose(option);
                onClose();
              }}
            >
              {optionLabel(t, option)}
              {option === sleep.option ? <Icon name="check" size={15} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}
