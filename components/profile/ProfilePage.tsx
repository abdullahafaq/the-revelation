'use client';

import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { PROFILE_TABS, type ProfileTab, profileHref, tabFromHash } from '@/lib/profile/tab';
import { ProfileFocusProvider } from './ProfileFocus';
import styles from './ProfilePage.module.css';
import { ProfilePanel } from './ProfilePanel';
import { OverviewSkeleton } from './ProfileSkeleton';
import { ProfileTabs } from './ProfileTabs';

interface ProfilePageCopy {
  pageAria: string;
  tabOverview: string;
  tabJournal: string;
  tabBookmarks: string;
  tabSettings: string;
  /** Read out while the skeleton stands in for the open tab. */
  loading: string;
}

interface ProfilePageProps {
  copy: ProfilePageCopy;
  /** The painted hero, with the badge, name and sign-in button in it. */
  hero: ReactNode;
  /** One slot per tab; only the open one is mounted. */
  panels: Record<ProfileTab, ReactNode>;
}

interface Open {
  tab: ProfileTab;
  focus: 'goal' | null;
}

/**
 * The page frame: the hero, the tabs, and the open tab's panel. The tab lives in the URL hash
 * (`#journal`, `#goal` for Settings on the goal row), changed in place so Back still leaves the page.
 */
export function ProfilePage({ copy, hero, panels }: ProfilePageProps) {
  // The server renders Overview for everyone; the hash is read after mount.
  const [open, setOpen] = useState<Open>({ tab: 'overview', focus: null });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setOpen(tabFromHash(window.location.hash));
    read();
    setReady(true);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  const select = useCallback((tab: ProfileTab) => {
    setOpen({ tab, focus: null });
    window.history.replaceState(null, '', profileHref(tab));
  }, []);

  const labels: Record<ProfileTab, string> = {
    overview: copy.tabOverview,
    journal: copy.tabJournal,
    bookmarks: copy.tabBookmarks,
    settings: copy.tabSettings,
  };

  return (
    <ProfileFocusProvider value={open.focus}>
      {hero}
      <ProfileTabs
        tabs={PROFILE_TABS.map((id) => ({ id, label: labels[id] }))}
        selected={open.tab}
        onSelect={select}
        label={copy.pageAria}
      />
      <div className={styles.body}>
        {/* Until the hash is read no panel is open; the cached HTML shows the shape loading.tsx does. */}
        {ready ? null : (
          <div role="status" aria-busy="true">
            <span className="visually-hidden">{copy.loading}</span>
            <OverviewSkeleton />
          </div>
        )}
        {PROFILE_TABS.map((id) => (
          <ProfilePanel key={id} tab={id} selected={ready && open.tab === id}>
            {panels[id]}
          </ProfilePanel>
        ))}
      </div>
    </ProfileFocusProvider>
  );
}
