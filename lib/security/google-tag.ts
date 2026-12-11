// Google Tag Manager with a GA4 tag (D-080). The hosts follow Google's CSP guide for GTM + GA4.

export const GOOGLE_TAG_HOSTS = {
  'script-src': ['https://*.googletagmanager.com'],
  'img-src': ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
  'connect-src': [
    'https://*.google-analytics.com',
    'https://*.analytics.google.com',
    'https://*.googletagmanager.com',
  ],
} as const;

/** gtm.js for a container id already checked by the site schema (`GTM-` + letters and digits). */
function googleTagSrc(id: string): string {
  return `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
}

type Gtag = (...args: unknown[]) => void;
type TagWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };

/**
 * Google's bootstrap, plus Consent Mode defaults that turn advertising and personalisation off before
 * any tag fires, then gtm.js. Runs only once analytics is allowed (D-080, D-128); calling it again is a no-op.
 */
export function loadGoogleTag(id: string): void {
  const w = window as TagWindow;
  if (document.querySelector('script[data-google-tag]')) return;
  w.dataLayer = w.dataLayer ?? [];
  // gtag must push the arguments object itself, as Google's snippet does.
  w.gtag = function gtag() {
    // biome-ignore lint/complexity/noArguments: Google's tag reads the arguments object, not an array.
    w.dataLayer?.push(arguments);
  };
  w.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  w.gtag('js', new Date());
  const script = document.createElement('script');
  script.async = true;
  script.src = googleTagSrc(id);
  script.dataset.googleTag = '';
  document.head.appendChild(script);
}

/** After a "Decline": stop storage for this page and remove the _ga cookies already set. */
export function stopGoogleTag(): void {
  const w = window as TagWindow;
  w.gtag?.('consent', 'update', { analytics_storage: 'denied' });
  const host = location.hostname;
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim();
    if (!name?.startsWith('_ga')) continue;
    for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) {
      // biome-ignore lint/suspicious/noDocumentCookie: expiring Google's own cookies; the Cookie Store API is missing in Firefox and older Safari.
      document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }
}
