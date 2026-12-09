/** The address inside a CSS `url()` value (as read from a custom property), or null. */
export function cssUrl(value: string): string | null {
  const match = /^url\(\s*(['"]?)(.*)\1\s*\)$/.exec(value.trim());
  return match?.[2] || null;
}
