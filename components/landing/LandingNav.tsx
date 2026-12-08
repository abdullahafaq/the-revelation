'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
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
    signIn: { label: string; href: string } | null;
  };
}

/** How far above the hero's bottom the nav turns solid (Landing board: heroH − 90). */
const SOLID_BEFORE_END = 90;
const DIRECTION_SLACK = 2;

/** The landing nav: transparent on the hero, then solid; hides going down, returns going up. */
export function LandingNav({ logo, logoLabel, navLabel, menuLabel, insideId, links }: LandingNavProps) {
  const phase = useOpeningPhase();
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

  const items = (
    <>
      <a href={`#${insideId}`} className={styles.link} onClick={jump}>
        {links.howItWorks}
      </a>
      {links.signIn ? (
        // Sign-in is an API route that redirects to Quran ID, so a plain link, not client navigation.
        <a href={links.signIn.href} className={styles.link}>
          {links.signIn.label}
        </a>
      ) : null}
      <Link href={links.openApp.href} className={styles.link}>
        {links.openApp.label} <span aria-hidden="true">↗</span>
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
          {items}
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
          {items}
        </nav>
      ) : null}
    </header>
  );
}
