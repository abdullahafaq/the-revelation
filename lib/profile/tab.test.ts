import { describe, expect, it } from 'vitest';
import { profileHref, tabFromHash } from './tab.ts';

describe('tabFromHash', () => {
  it('reads each tab from the hash', () => {
    expect(tabFromHash('#overview')).toEqual({ tab: 'overview', focus: null });
    expect(tabFromHash('#journal')).toEqual({ tab: 'journal', focus: null });
    expect(tabFromHash('#bookmarks')).toEqual({ tab: 'bookmarks', focus: null });
    expect(tabFromHash('#settings')).toEqual({ tab: 'settings', focus: null });
  });

  it('opens Settings with the goal in focus for #goal', () => {
    expect(tabFromHash('#goal')).toEqual({ tab: 'settings', focus: 'goal' });
  });

  it('falls back to Overview for no hash, a hidden tab or anything unknown', () => {
    for (const hash of ['', '#', '#reminders', '#x', 'journal', '#Journal']) {
      expect(tabFromHash(hash)).toEqual({ tab: 'overview', focus: null });
    }
  });
});

describe('profileHref', () => {
  it('links to a tab or to the goal', () => {
    expect(profileHref('settings')).toBe('/profile#settings');
    expect(profileHref('goal')).toBe('/profile#goal');
    expect(profileHref('overview')).toBe('/profile#overview');
  });
});
