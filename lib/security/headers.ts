// Response headers for every route (SECURITY.md). Pure, so next.config.ts and the tests share it.

export interface Header {
  key: string;
  value: string;
}

interface CspOptions {
  /** `next dev` needs eval for React's debugging and Fast Refresh; production never gets it. */
  dev: boolean;
  /** Extra origins per directive, e.g. the Quran Foundation hosts from M2. */
  allow?: Partial<
    Record<'script-src' | 'connect-src' | 'img-src' | 'media-src' | 'frame-src', readonly string[]>
  >;
}

/**
 * The CSP. `script-src 'unsafe-inline'` is the one relaxation: nonces would force dynamic
 * rendering and turn off the cached surah pages (D-012).
 */
export function contentSecurityPolicy({ dev, allow = {} }: CspOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      ...(dev ? ["'unsafe-eval'"] : []),
      ...(allow['script-src'] ?? []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...(allow['img-src'] ?? [])],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(dev ? ['ws:'] : []), ...(allow['connect-src'] ?? [])],
    'media-src': ["'self'", ...(allow['media-src'] ?? [])],
    'frame-src': ["'self'", ...(allow['frame-src'] ?? [])],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, sources]) => `${name} ${sources.join(' ')}`);
  if (!dev) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}

export function securityHeaders(options: CspOptions): Header[] {
  const headers: Header[] = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(options) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
    },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ];
  // HSTS on localhost would pin http://localhost to https in the developer's browser.
  if (!options.dev) {
    headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' });
  }
  return headers;
}
