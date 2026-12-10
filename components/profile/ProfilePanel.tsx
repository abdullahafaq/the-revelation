'use client';

import type { ReactNode } from 'react';
import { type ProfileTab, panelId, tabId } from '@/lib/profile/tab';
import { useProfileFocus } from './ProfileFocus';
import styles from './ProfilePage.module.css';

interface ProfilePanelProps {
  tab: ProfileTab;
  selected: boolean;
  children: ReactNode;
}

/**
 * One tab's panel. Only the open one holds its content, so a panel that loads data does so when it
 * is opened, not when the page is.
 */
export function ProfilePanel({ tab, selected, children }: ProfilePanelProps) {
  const focus = useProfileFocus();
  return (
    <div
      role="tabpanel"
      id={panelId(tab)}
      aria-labelledby={tabId(tab)}
      hidden={!selected}
      className={styles.panel}
      data-focus={tab === 'settings' && selected ? (focus ?? undefined) : undefined}
    >
      {selected ? children : null}
    </div>
  );
}
