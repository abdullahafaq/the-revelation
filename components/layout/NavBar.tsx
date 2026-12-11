'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type MouseEvent, type ReactNode, useEffect, useState } from 'react';
import { AccountBadge } from '@/components/account/AccountBadge';
import { useSearch } from '@/components/search/SearchProvider';
import { Icon, type IconName } from '@/components/ui/Icon';
import { isNavItemActive } from '@/lib/nav/active';
import styles from './NavBar.module.css';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: IconName;
  children?: readonly string[];
}

interface NavBarProps {
  items: NavItem[];
  search: { href: string; label: string };
  recite: { href: string; label: string };
  mainLabel: string;
  tabsLabel: string;
  logoFull: ReactNode;
  logoMark: ReactNode;
  /** Shown centred in the bar on phones, where the tabs have moved to the bottom bar. */
  siteName: string;
}

const PROFILE_ID = 'profile';
const RECITE_ID = 'recite';

export function NavBar({
  items,
  search,
  recite,
  mainLabel,
  tabsLabel,
  logoFull,
  logoMark,
  siteName,
}: NavBarProps) {
  const pathname = usePathname();
  const searchControl = useSearch();
  const [scrolled, setScrolled] = useState(false);

  function handleSearchClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!searchControl) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    searchControl.open(event.currentTarget);
  }

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const tabs = items.filter((item) => item.id !== PROFILE_ID);
  const tabbarItems = items.filter((item) => item.id !== RECITE_ID);
  const profile = items.find((item) => item.id === PROFILE_ID);
  const reciteActive = pathname === recite.href || pathname.startsWith(`${recite.href}/`);

  return (
    <>
      <header className={styles.bar} data-scrolled={scrolled || undefined}>
        {/* The logo's own accessible name (the site's name) names this link, matching its visible text. */}
        <Link href="/" className={styles.home}>
          <span className={styles.full}>{logoFull}</span>
          <span className={styles.mark}>{logoMark}</span>
        </Link>
        {/* The home link already carries the name, so this is for the eye only. */}
        <span className={styles.title} aria-hidden="true">
          {siteName}
        </span>
        <nav aria-label={mainLabel} className={styles.tabs}>
          {tabs.map((item) => {
            const current = isNavItemActive(pathname, item);
            return (
              <Link
                key={item.id}
                href={item.href}
                className={styles.tab}
                aria-current={current ? 'page' : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <Link
          href={search.href}
          className={styles.search}
          aria-label={search.label}
          aria-keyshortcuts="Meta+K Control+K"
          onClick={handleSearchClick}
          onPointerEnter={searchControl?.prefetchChapters}
          onFocus={searchControl?.prefetchChapters}
        >
          <Icon name="search" size={19} />
        </Link>
        <Link
          href={recite.href}
          className={styles.recite}
          aria-label={recite.label}
          aria-current={reciteActive ? 'page' : undefined}
        >
          <Icon name="mic" size={19} />
        </Link>
        {profile ? (
          <Link
            href={profile.href}
            className={styles.avatar}
            aria-label={profile.label}
            aria-current={isNavItemActive(pathname, profile) ? 'page' : undefined}
          >
            <AccountBadge context="on-ivory" size={32} />
          </Link>
        ) : null}
      </header>
      <nav aria-label={tabsLabel} className={styles.tabbar}>
        {tabbarItems.map((item) => {
          const current = isNavItemActive(pathname, item);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={styles.tabbarItem}
              aria-current={current ? 'page' : undefined}
            >
              <span className={styles.tabbarIcon}>
                {item.id === PROFILE_ID ? (
                  <AccountBadge context="on-night" size={24} signedOutIcon={item.icon} />
                ) : (
                  <Icon name={item.icon} size={23} />
                )}
              </span>
              <span className={styles.tabbarLabel}>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
