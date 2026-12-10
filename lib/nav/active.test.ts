import { describe, expect, it } from 'vitest';
import { isNavItemActive } from './active.ts';

describe('isNavItemActive', () => {
  const explore = {
    href: '/explore',
    children: ['/feelings', '/duas', '/story', '/they-ask'],
  };

  it('matches the item href and nested paths under it', () => {
    expect(isNavItemActive('/explore', explore)).toBe(true);
    expect(isNavItemActive('/explore/anything', explore)).toBe(true);
    expect(isNavItemActive('/quran', { href: '/quran' })).toBe(true);
    expect(isNavItemActive('/quran/2', { href: '/quran' })).toBe(true);
  });

  it('matches every listed child path and its nested routes', () => {
    expect(isNavItemActive('/feelings', explore)).toBe(true);
    expect(isNavItemActive('/feelings/anxious', explore)).toBe(true);
    expect(isNavItemActive('/duas', explore)).toBe(true);
    expect(isNavItemActive('/story', explore)).toBe(true);
    expect(isNavItemActive('/they-ask', explore)).toBe(true);
  });

  it('does not match sibling paths or shared prefixes without a slash boundary', () => {
    expect(isNavItemActive('/today', explore)).toBe(false);
    expect(isNavItemActive('/quran', explore)).toBe(false);
    expect(isNavItemActive('/journey', explore)).toBe(false);
    expect(isNavItemActive('/profile', explore)).toBe(false);
    expect(isNavItemActive('/explore-more', explore)).toBe(false);
    expect(isNavItemActive('/feelings-extra', explore)).toBe(false);
    expect(isNavItemActive('/duas-old', explore)).toBe(false);
  });
});
