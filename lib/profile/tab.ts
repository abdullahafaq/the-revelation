import { HIDDEN_PAGES } from '../routes/hidden-pages.ts';

export const PROFILE_TABS = ['overview', 'journal', 'bookmarks', 'settings'] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number];

export interface TabFromHash {
  tab: ProfileTab;
  /** `#goal` opens Settings and asks it to bring the reading-goal row into view. */
  focus: 'goal' | null;
}

/** Which tab a URL hash names; anything else (including the hidden Reminders tab) is Overview. */
export function tabFromHash(hash: string): TabFromHash {
  const name = hash.startsWith('#') ? hash.slice(1) : '';
  if (name === 'goal') return { tab: 'settings', focus: 'goal' };
  const tab = PROFILE_TABS.find((candidate) => candidate === name);
  return { tab: tab ?? 'overview', focus: null };
}

/** The Profile URL for a tab, or for the reading-goal row in Settings. */
export function profileHref(target: ProfileTab | 'goal'): string {
  return `${HIDDEN_PAGES.profile}#${target}`;
}

export function tabId(tab: ProfileTab): string {
  return `profile-tab-${tab}`;
}

export function panelId(tab: ProfileTab): string {
  return `profile-panel-${tab}`;
}
