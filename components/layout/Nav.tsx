import { Logo } from '@/components/layout/Logo';
import type { IconName } from '@/components/ui/Icon';
import { copy, pageCopy } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { NavBar, type NavItem } from './NavBar';

const NAV_ICONS: Record<string, IconName> = {
  today: 'today',
  quran: 'quran',
  journey: 'journey',
  feelings: 'feelings',
  duas: 'duas',
  profile: 'profile',
};

/** The floating glass nav: pill tabs on desktop, a compact bar and a bottom tab bar below 744px. */
export function Nav() {
  const site = getSite();
  const items: NavItem[] = site.nav.map((item) => ({
    id: item.id,
    href: item.href,
    label: pageCopy('nav', item.id),
    icon: NAV_ICONS[item.id] ?? 'story',
  }));
  const mark = copy('shell.logoMark');
  return (
    <NavBar
      items={items}
      homeLabel={copy('shell.homeLabel')}
      mainLabel={copy('shell.mainNavLabel')}
      tabsLabel={copy('shell.tabNavLabel')}
      logoFull={<Logo name={site.name} mark={mark} variant="full" size={36} />}
      logoMark={<Logo name={site.name} mark={mark} variant="mark" size={32} />}
    />
  );
}
