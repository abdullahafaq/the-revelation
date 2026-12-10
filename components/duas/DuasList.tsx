'use client';

import type { ReactNode } from 'react';
import styles from './DuasList.module.css';
import { useDuasSession } from './DuasSession';
import { NeedsView } from './NeedsView';
import { PeopleTimeline } from './PeopleTimeline';

interface DuasListProps {
  /** The note under the list: what these duas are, and where to report a mistake. */
  note: ReactNode;
}

/** The grid under the hero: the prophets or the needs, by the hero's switch, with the note under it. */
export function DuasList({ note }: DuasListProps) {
  const { view } = useDuasSession();
  return (
    <div className={styles.body}>
      {/* Keyed by view, so switching fades the new one in. */}
      <div className={styles.view} key={view}>
        {view === 'prophets' ? <PeopleTimeline /> : <NeedsView />}
      </div>
      {note}
    </div>
  );
}
