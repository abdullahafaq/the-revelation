'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { AccountBadge } from '@/components/account/AccountBadge';
import { useSearch } from '@/components/search/SearchProvider';
import { Icon, type IconName } from '@/components/ui/Icon';
import { isNavItemActive } from '@/lib/nav/active';
import styles from './NavBar.module.css';
import { NavPill } from './NavPill';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: IconName;
  children?: readonly string[];
}

interface DiscoverMenuItem {
  id: string;
  href: string;
  title: string;
  meta: string;
  icon: IconName;
}

export interface DiscoverMenuGroup {
  id: string;
  title: string;
  items: DiscoverMenuItem[];
}

interface NavBarProps {
  items: NavItem[];
  menuGroups: DiscoverMenuGroup[];
  exploreMenuLabel: string;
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
const EXPLORE_ID = 'explore';
const OPEN_INTENT_MS = 120;
const CLOSE_DELAY_MS = 200;

export function NavBar({
  items,
  menuGroups,
  exploreMenuLabel,
  search,
  recite,
  mainLabel,
  tabsLabel,
  logoFull,
  logoMark,
  siteName,
}: NavBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchControl = useSearch();
  const [scrolled, setScrolled] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [focusedTab, setFocusedTab] = useState<string | null>(null);
  const [clickedTab, setClickedTab] = useState<string | null>(null);
  const exploreMenuId = useId();
  const exploreWrapRef = useRef<HTMLDivElement>(null);
  const exploreTriggerRef = useRef<HTMLAnchorElement>(null);
  const explorePanelRef = useRef<HTMLElement>(null);
  const openTimer = useRef(0);
  const closeTimer = useRef(0);

  const clearTimers = useCallback(() => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  }, []);

  const scheduleOpen = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    if (exploreOpen) return;
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setExploreOpen(true), OPEN_INTENT_MS);
  }, [exploreOpen]);

  const scheduleClose = useCallback(() => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setExploreOpen(false), CLOSE_DELAY_MS);
  }, []);

  const closeExplore = useCallback(
    (returnFocus = false) => {
      clearTimers();
      // Focusing the link opens the menu, so the close has to come after it.
      if (returnFocus) exploreTriggerRef.current?.focus();
      setExploreOpen(false);
    },
    [clearTimers],
  );

  // Close the dropdown on route change, when the clicked link has become the current one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname intentionally triggers closing the menu.
  useEffect(() => {
    closeExplore(false);
    setClickedTab(null);
  }, [pathname, closeExplore]);

  useEffect(() => clearTimers, [clearTimers]);

  function handleExploreBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget as Node | null;
    if (next && exploreWrapRef.current?.contains(next)) return;
    closeExplore(false);
  }

  function focusMenuLink(index: number) {
    const links = explorePanelRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]');
    if (!links || links.length === 0) return;
    const bounded = (index + links.length) % links.length;
    links[bounded]?.focus();
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLAnchorElement>, href: string) {
    if (event.key === ' ') {
      event.preventDefault();
      closeExplore(false);
      router.push(href);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      clearTimers();
      setExploreOpen(true);
      requestAnimationFrame(() => focusMenuLink(0));
    } else if (event.key === 'Escape' && exploreOpen) {
      event.preventDefault();
      closeExplore(true);
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeExplore(true);
      return;
    }
    const links = [...(explorePanelRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])];
    if (links.length === 0) return;
    const activeIndex = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      focusMenuLink(activeIndex + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      focusMenuLink(activeIndex <= 0 ? links.length - 1 : activeIndex - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusMenuLink(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusMenuLink(links.length - 1);
    }
  }

  function handleSearchClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!searchControl) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    searchControl.open(event.currentTarget);
  }

  /** Tells the pill where the pointer, the keyboard focus or a click that is still loading is. */
  function pillProps(id: string) {
    return {
      'data-tab': id,
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setHoveredTab(id);
      },
      onPointerLeave: () => setHoveredTab(null),
      onBlur: () => setFocusedTab(null),
      onClick: (event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (id !== currentTab) setClickedTab(id);
      },
    };
  }

  function handleTabFocus(event: FocusEvent<HTMLAnchorElement>, id: string) {
    if (event.currentTarget.matches(':focus-visible')) setFocusedTab(id);
  }

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const tabs = items.filter((item) => item.id !== PROFILE_ID);
  const currentTab = tabs.find((item) => isNavItemActive(pathname, item))?.id ?? null;
  const pillTab = exploreOpen ? EXPLORE_ID : (hoveredTab ?? focusedTab ?? clickedTab ?? currentTab);
  const tabbarItems = items;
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
          <NavPill target={pillTab} />
          {tabs.map((item) => {
            const current = isNavItemActive(pathname, item);
            if (item.id === EXPLORE_ID && menuGroups.length > 0) {
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions: hover/blur container around the interactive Discover link and dropdown nav.
                <div
                  key={item.id}
                  ref={exploreWrapRef}
                  className={styles.exploreWrap}
                  onMouseEnter={scheduleOpen}
                  onMouseLeave={scheduleClose}
                  onBlur={handleExploreBlur}
                >
                  <Link
                    ref={exploreTriggerRef}
                    href={item.href}
                    className={styles.tab}
                    data-label={item.label}
                    {...pillProps(item.id)}
                    aria-current={current ? 'page' : undefined}
                    aria-haspopup="true"
                    aria-expanded={exploreOpen}
                    aria-controls={exploreMenuId}
                    onFocus={(event) => {
                      handleTabFocus(event, item.id);
                      clearTimers();
                      setExploreOpen(true);
                    }}
                    onKeyDown={(e) => handleTriggerKeyDown(e, item.href)}
                  >
                    {item.label}
                  </Link>
                  {exploreOpen ? (
                    <nav
                      ref={explorePanelRef}
                      id={exploreMenuId}
                      aria-label={exploreMenuLabel}
                      className={styles.explorePanel}
                      onKeyDown={handleMenuKeyDown}
                    >
                      <div className={styles.exploreColumns}>
                        {menuGroups.map((group) => (
                          <div key={group.id} className={styles.exploreGroup}>
                            <p id={`${exploreMenuId}-${group.id}`} className={styles.exploreKicker}>
                              {group.title}
                            </p>
                            <ul
                              className={styles.exploreList}
                              aria-labelledby={`${exploreMenuId}-${group.id}`}
                            >
                              {group.items.map((entry) => (
                                <li key={entry.id}>
                                  <Link
                                    href={entry.href}
                                    className={styles.exploreItem}
                                    aria-current={pathname === entry.href ? 'page' : undefined}
                                    onClick={() => closeExplore(false)}
                                  >
                                    <Icon name={entry.icon} size={21} className={styles.exploreIcon} />
                                    <span className={styles.exploreText}>
                                      <span className={styles.exploreTitle}>{entry.title}</span>
                                      <span className={styles.exploreMeta}>{entry.meta}</span>
                                    </span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </nav>
                  ) : null}
                </div>
              );
            }
            return (
              <Link
                key={item.id}
                href={item.href}
                className={styles.tab}
                data-label={item.label}
                {...pillProps(item.id)}
                onFocus={(event) => handleTabFocus(event, item.id)}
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
