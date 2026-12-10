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
export function googleTagSrc(id: string): string {
  return `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
}

/**
 * Google's bootstrap, plus Consent Mode defaults that turn advertising and personalisation off
 * before any tag fires. A constant: no request data reaches it.
 */
export const GOOGLE_TAG_INIT = [
  'window.dataLayer=window.dataLayer||[];',
  'function gtag(){dataLayer.push(arguments);}',
  "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});",
  "gtag('js',new Date());",
].join('');
