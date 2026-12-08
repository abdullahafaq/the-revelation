/** Absolute http(s) links leave the site: they get rel="noopener noreferrer" (SECURITY.md rule 4). */
export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
