/** Whether a nav item is active for the current pathname, including any content-listed child paths. */
export function isNavItemActive(
  pathname: string,
  item: { href: string; children?: readonly string[] },
): boolean {
  const matches = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  return matches(item.href) || (item.children?.some(matches) ?? false);
}
