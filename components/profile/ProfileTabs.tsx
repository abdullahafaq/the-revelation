'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { type ProfileTab, panelId, tabId } from '@/lib/profile/tab';
import { useReducedMotion } from '@/lib/ui/motion';
import { revealScroll } from '@/lib/ui/reveal-scroll';
import styles from './ProfileTabs.module.css';

interface ProfileTabItem {
  id: ProfileTab;
  label: string;
}

interface ProfileTabsProps {
  tabs: readonly ProfileTabItem[];
  selected: ProfileTab;
  onSelect(tab: ProfileTab): void;
  /** Names the tab list. */
  label: string;
}

/** Index the arrow keys, Home and End move to; null for any other key. */
function targetIndex(key: string, from: number, count: number): number | null {
  if (key === 'ArrowRight') return (from + 1) % count;
  if (key === 'ArrowLeft') return (from - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** The frosted segmented control under the hero. It sticks under the nav, and its band fades in once it does. */
export function ProfileTabs({ tabs, selected, onSelect, label }: ProfileTabsProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [stuck, setStuck] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const mark = sentinel.current;
    const sticky = bar.current;
    if (!mark || !sticky) return;
    // The sentinel leaves the view's top edge, under the nav, at the moment the bar sticks.
    const top = getComputedStyle(sticky).top;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: `-${top} 0px 0px 0px` },
    );
    observer.observe(mark);
    return () => observer.disconnect();
  }, []);

  // With larger text the phone's chips scroll sideways, and the open one (Settings from `#goal`) can start out of view.
  const open = tabs.findIndex((item) => item.id === selected);
  useEffect(() => {
    const row = list.current;
    const tab = buttons.current[open];
    if (!row || !tab) return;
    const left = revealScroll(
      { scroll: row.scrollLeft, width: row.clientWidth },
      { start: tab.offsetLeft, end: tab.offsetLeft + tab.offsetWidth },
    );
    if (left !== null) row.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
  }, [open, reduced]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = tabs.findIndex((tab) => tab.id === selected);
    const to = targetIndex(event.key, from, tabs.length);
    const next = to === null ? undefined : tabs[to];
    if (!next) return;
    event.preventDefault();
    onSelect(next.id);
    buttons.current[to ?? 0]?.focus();
  };

  return (
    <>
      <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
      <div ref={bar} className={styles.bar} data-stuck={stuck || undefined}>
        <div className={styles.band} aria-hidden="true" />
        <div ref={list} role="tablist" aria-label={label} className={styles.list} onKeyDown={onKeyDown}>
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => {
                buttons.current[index] = node;
              }}
              type="button"
              role="tab"
              id={tabId(tab.id)}
              aria-selected={tab.id === selected}
              aria-controls={panelId(tab.id)}
              tabIndex={tab.id === selected ? 0 : -1}
              className={styles.tab}
              onClick={() => onSelect(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
