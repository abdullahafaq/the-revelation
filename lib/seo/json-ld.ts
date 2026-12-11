export interface BreadcrumbItem {
  name: string;
  /** Path starting with `/`. */
  path: string;
}

/** Serialises JSON-LD safely for a `<script type="application/ld+json">` tag. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

function joinUrl(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/$/, '');
  return path === '/' ? `${base}/` : `${base}${path}`;
}

/** WebSite and Organization structured data for the landing page. */
export function landingJsonLd(site: { name: string; url: string; description: string }) {
  const base = site.url.replace(/\/$/, '');
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: site.name,
      url: `${base}/`,
      description: site.description,
      inLanguage: 'en',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: site.name,
      url: `${base}/`,
      logo: `${base}/icon-512.png`,
    },
  ];
}

interface SurahArticleInput {
  siteName: string;
  siteUrl: string;
  path: string;
  headline: string;
  description: string;
  name: string;
  nameArabic: string;
  meaning: string;
}

/** Article structured data for a surah page; carries only surah names and our story description, never Quran text. */
export function surahArticleJsonLd(input: SurahArticleInput) {
  const base = input.siteUrl.replace(/\/$/, '');
  const alternateName = [input.nameArabic, input.meaning].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    url: joinUrl(input.siteUrl, input.path),
    about: {
      '@type': 'Thing',
      name: input.name,
      ...(alternateName.length > 0 ? { alternateName } : {}),
    },
    isPartOf: {
      '@type': 'WebSite',
      name: input.siteName,
      url: `${base}/`,
    },
    inLanguage: 'en',
  };
}

/** BreadcrumbList structured data for surah, feeling and journey pages. */
export function breadcrumbJsonLd(siteUrl: string, items: readonly BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: joinUrl(siteUrl, item.path),
    })),
  };
}

interface WebAppInput {
  siteName: string;
  siteUrl: string;
  path: string;
  name: string;
  description: string;
  features: readonly string[];
}

/** WebApplication structured data for Recite and its mushaf: free, in the browser, on-device (D-126). */
export function webAppJsonLd(input: WebAppInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: input.name,
    url: joinUrl(input.siteUrl, input.path),
    description: input.description,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires a microphone and WebAssembly',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    featureList: [...input.features],
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: input.siteName, url: joinUrl(input.siteUrl, '/') },
  };
}
