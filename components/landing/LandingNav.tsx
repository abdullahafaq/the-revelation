'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AccountBadge } from '@/components/account/AccountBadge';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useWelcomeHref } from '@/lib/onboarding/use-welcome-href';
import { useSavedPlace } from '@/lib/progress/use-saved-place';
import { readerHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import { HERO_ID, NAV_PHASE, skipOpening, useOpeningPhase } from '@/lib/ui/opening';
import styles from './LandingNav.module.css';

interface LandingNavProps {
  logo: ReactNode;
  logoLabel: string;
  navLabel: string;
  menuLabel: string;
  insideId: string;
  links: {
    howItWorks: string;
    openApp: { label: string; href: string };
    /** What "Open the app" becomes on a device with a saved place. Names in mushaf order, empty while QF is down. */
    resume: { template: string; surahNames: readonly string[] };
    signIn: { label: string; href: string } | null;
    /** Where Sign in points once the reader is signed in: their profile, shown as their initials. */
    profile: { label: string; href: string };
  };
}

/** How far above the hero's bottom the nav turns solid (Landing board: heroH − 90). */
const SOLID_BEFORE_END = 90;
const DIRECTION_SLACK = 2;

/** The landing nav: transparent on the hero, then solid; hides going down, returns going up. */
export function LandingNav({ logo, logoLabel, navLabel, menuLabel, insideId, links }: LandingNavProps) {
  const phase = useOpeningPhase();
  const { status } = useAccount();
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const heroH = document.getElementById(HERO_ID)?.offsetHeight ?? window.innerHeight;
      const past = y > heroH - SOLID_BEFORE_END;
      const direction = y - last;
      last = y;
      setSolid(past);
      setHidden((was) =>
        past && direction > DIRECTION_SLACK ? true : direction < -DIRECTION_SLACK || !past ? false : was,
      );
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenu(false);
      menuButton.current?.focus();
    };
    // The menu is for phones; widening the window to the desktop links closes it.
    const wide = window.matchMedia('(min-width: 744px)');
    const onWide = () => {
      if (wide.matches) setMenu(false);
    };
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [menu]);

  const jump = () => {
    skipOpening();
    setMenu(false);
  };

  const signedIn = status === 'signed-in';
  const openAppHref = useWelcomeHref(links.openApp.href);
  const place = useSavedPlace();
  const placeName = place ? links.resume.surahNames[place.surah - 1] : undefined;
  const app = place
    ? {
        label: fill(links.resume.template, {
          place: [placeName, `${place.surah}:${place.ayah}`].filter(Boolean).join(' '),
        }),
        href: readerHref(place.surah, place.ayah),
      }
    : { label: links.openApp.label, href: openAppHref };
  // Sign-in is an API route that redirects to Quran ID, so a plain link, not client navigation.
  const signInLink = (signIn: { label: string; href: string }, off = false) => (
    <a href={signIn.href} className={styles.link} data-off={off || undefined}>
      {signIn.label}
    </a>
  );
  const avatar = (
    <span className={styles.avatar}>
      <AccountBadge context="on-dawn" size={32} />
    </span>
  );

  const items = (inMenu: boolean) => (
    <>
      <a href={`#${insideId}`} className={styles.link} onClick={jump}>
        {links.howItWorks}
      </a>
      {!links.signIn ? null : inMenu ? (
        signedIn ? (
          <Link href={links.profile.href} className={styles.link} onClick={() => setMenu(false)}>
            {avatar}
            {links.profile.label}
          </Link>
        ) : (
          signInLink(links.signIn)
        )
      ) : (
        // Both sit in one slot, as wide as the wider, so the swap never moves the other links.
        <span className={styles.slot}>
          {signInLink(links.signIn, signedIn)}
          <Link
            href={links.profile.href}
            className={styles.avatarLink}
            aria-label={links.profile.label}
            data-off={!signedIn || undefined}
          >
            {avatar}
          </Link>
        </span>
      )}
      <Link href={app.href} className={styles.link}>
        {app.label} <span aria-hidden="true">→</span>
      </Link>
    </>
  );

  return (
    <header
      className={styles.nav}
      data-ready={phase >= NAV_PHASE || undefined}
      data-solid={solid || undefined}
      data-hidden={(hidden && !menu) || undefined}
    >
      <div className={styles.inner}>
        <a href="#top" className={styles.logo} aria-label={logoLabel}>
          {logo}
        </a>
        <nav aria-label={navLabel} className={styles.links}>
          {items(false)}
        </nav>
        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-label={menuLabel}
          aria-expanded={menu}
          aria-controls="landing-menu"
          onClick={() => setMenu((open) => !open)}
        >
          <Icon name={menu ? 'close' : 'menu'} size={22} />
        </button>
      </div>
      {menu ? (
        <nav id="landing-menu" aria-label={navLabel} className={styles.menu}>
          {items(true)}
        </nav>
      ) : null}
    </header>
  );
}
