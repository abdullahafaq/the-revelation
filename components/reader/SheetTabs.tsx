'use client';

import type { KeyboardEvent } from 'react';
import styles from './SheetTabs.module.css';

interface Tab<T extends string> {
  value: T;
  label: string;
}

interface SheetTabsProps<T extends string> {
  label: string;
  tabs: Tab<T>[];
  value: T;
  /** The tabpanel these tabs switch. */
  panelId: string;
  onChange(value: T): void;
}

/** The sheet's Tafsir · Lessons · Reflections pills: real tabs, arrows move between them. */
export function SheetTabs<T extends string>({ label, tabs, value, panelId, onChange }: SheetTabsProps<T>) {
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const at = tabs.findIndex((tab) => tab.value === value);
    const index =
      event.key === 'ArrowRight'
        ? (at + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (at - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : null;
    if (index === null) return;
    event.preventDefault();
    const next = tabs[index];
    if (!next) return;
    onChange(next.value);
    event.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={styles.list}>
      {tabs.map((tab) => {
        const on = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            id={`${panelId}-${tab.value}`}
            role="tab"
            aria-selected={on}
            aria-controls={panelId}
            tabIndex={on ? 0 : -1}
            data-value={tab.value}
            className={styles.tab}
            onClick={() => onChange(tab.value)}
            onKeyDown={move}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
