'use client';

import type { MouseEvent } from 'react';
import { PRACTISE_TABS, type PractiseTab, practiseTabHref } from '@/lib/recite/range';
import styles from './PractiseHero.module.css';
import { usePractise } from './practise-context';

const LABELS: Record<PractiseTab, string> = {
  home: 'tabHome',
  learn: 'tabLearn',
  recite: 'tabRecite',
  test: 'tabTest',
  progress: 'tabProgress',
};

/** The page's title, its one line, and the five tabs. Each tab is a link, so it can be shared and Back works. */
export function PractiseHero() {
  const { copy, tab, onTab, bare } = usePractise();
  if (bare) return null;

  const open = (event: MouseEvent, to: PractiseTab) => {
    // A new tab or window is the browser's own business.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onTab(to);
  };

  return (
    <div className={styles.hero}>
      <h1 className={styles.title}>{copy.title}</h1>
      <p className={styles.lead}>{copy.lead}</p>
      <nav className={styles.tabs} aria-label={copy.tabsAria}>
        {PRACTISE_TABS.map((id) => (
          <a
            key={id}
            href={practiseTabHref(id)}
            className={styles.tab}
            aria-current={id === tab ? 'page' : undefined}
            onClick={(event) => open(event, id)}
          >
            {copy[LABELS[id]]}
          </a>
        ))}
      </nav>
    </div>
  );
}
