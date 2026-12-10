import type { Metadata } from 'next';
import { getSite } from '../content/site.ts';
import { ordinal } from '../text/ordinal.ts';
import { fill } from '../text/template.ts';

export interface PageMetadataInput {
  /** Page title; omit on the landing page to keep the root default title. */
  title?: string;
  /** OpenGraph title when `title` is omitted (e.g. the site name on `/`). */
  ogTitle?: string;
  description: string;
  path: string;
  robots?: Metadata['robots'];
}

const SHARE_IMAGE_ALT =
  'The Revelation — an eight-pointed star containing the Arabic calligraphy الوحي over Mount Hira under the Milky Way at night.';
const OG_IMAGE = { url: '/opengraph-image.jpg', width: 1200, height: 630, alt: SHARE_IMAGE_ALT };
const TWITTER_IMAGE = { url: '/twitter-image.jpg', alt: SHARE_IMAGE_ALT };

/**
 * Builds per-page metadata with matching canonical URL, OpenGraph and Twitter fields.
 * Next.js shallow-merges `openGraph` per route, so `siteName`, `type`, `locale` and `images` are set here too.
 */
export function pageMetadata({ title, ogTitle, description, path, robots }: PageMetadataInput): Metadata {
  const openGraphTitle = title ?? ogTitle;
  return {
    ...(title === undefined ? {} : { title }),
    description,
    alternates: { canonical: path },
    openGraph: {
      siteName: getSite().name,
      type: 'website',
      locale: 'en',
      ...(openGraphTitle === undefined ? {} : { title: openGraphTitle }),
      description,
      url: path,
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      ...(openGraphTitle === undefined ? {} : { title: openGraphTitle }),
      description,
      images: [TWITTER_IMAGE],
    },
    ...(robots === undefined ? {} : { robots }),
  };
}

/** Splits a comma-separated keywords string from content/copy into trimmed terms. */
export function parseKeywords(raw: string): string[] {
  return raw
    .split(',')
    .map((word) => word.trim())
    .filter(Boolean);
}

/** Surah page `<title>` piece (root layout appends `· <site name>`): `"Al-Alaq · Surah 96"`. */
export function surahMetaTitle(name: string, number: number, template: string): string {
  return fill(template, { name, n: number });
}

interface SurahDescriptionInput {
  place: 'makkah' | 'madinah';
  revealed: number;
  line: string | null;
}

interface SurahDescriptionCopy {
  eraMakkan: string;
  eraMadani: string;
  withLine: string;
  withoutLine: string;
}

/** Surah page meta description built from its revelation place, order and story line (never Quran text). */
export function surahMetaDescription(input: SurahDescriptionInput, copy: SurahDescriptionCopy): string {
  const era = input.place === 'madinah' ? copy.eraMadani : copy.eraMakkan;
  const order = ordinal(input.revealed);
  const line = input.line?.trim();
  if (!line) return fill(copy.withoutLine, { era, ordinal: order });
  return fill(copy.withLine, { era, ordinal: order, line });
}
