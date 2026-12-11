import { Logo } from '@/components/layout/Logo';
import { isIconName } from '@/components/ui/Icon';
import { copy, pageCopy } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { NavBar, type NavItem } from './NavBar';

/** The floating glass nav: pill tabs on desktop, a compact bar and a bottom tab bar below 744px. */
export function Nav() {
  const site = getSite();
  const items: NavItem[] = site.nav.map((item) => ({
    id: item.id,
    href: item.href,
    label: pageCopy('nav', item.id),
    icon: isIconName(item.icon) ? item.icon : 'story',
    ...(item.children ? { children: item.children } : {}),
  }));
  return (
    <NavBar
      items={items}
      search={{ href: site.search.href, label: copy('search.openAria') }}
      recite={{ href: '/recite', label: copy('recite.navAria') }}
      mainLabel={copy('shell.mainNavLabel')}
      tabsLabel={copy('shell.tabNavLabel')}
      logoFull={<Logo name={site.name} variant="full" size={36} />}
      logoMark={<Logo name={site.name} variant="mark" size={32} />}
      siteName={site.name}
    />
  );
}
