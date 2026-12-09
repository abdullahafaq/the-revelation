import 'server-only';

/** Every auth and user response: per reader, so never in a shared or browser cache. */
export const NO_STORE = 'private, no-store';

const DEFAULT_NEXT = '/today';
/** `next` rides in the login cookie, so a long one could push it past the browser's 4 KB cap. */
const NEXT_MAX = 512;
const SAME_SITE_PATH = /^\/(?![/\\])/;
const PROBE_ORIGIN = 'https://next.invalid';

export function cookieFrom(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

/** A browser always sends `Origin` on a cross-site POST, so only our own origin passes. */
export function isSameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin;
}

/** A cross-site form can't send `application/json` without a CORS preflight we never answer. */
export function isJsonWrite(request: Request): boolean {
  const type = request.headers.get('content-type') ?? '';
  return (type.split(';')[0] ?? '').trim().toLowerCase() === 'application/json';
}

export function isSecure(request: Request): boolean {
  return new URL(request.url).protocol === 'https:';
}

/**
 * Where to land after sign-in: a path on this site, else `/today`. The value is also resolved as a
 * URL, because browsers drop tabs and newlines, so `/\t/evil.com` would pass the pattern and still
 * leave the site.
 */
export function safeNext(value: string | null): string {
  if (!value || value.length > NEXT_MAX || !SAME_SITE_PATH.test(value)) return DEFAULT_NEXT;
  const url = new URL(value, PROBE_ORIGIN);
  if (url.origin !== PROBE_ORIGIN) return DEFAULT_NEXT;
  return `${url.pathname}${url.search}${url.hash}`;
}
