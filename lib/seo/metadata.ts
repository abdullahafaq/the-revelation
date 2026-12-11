import type { Metadata } from 'next';
import { copy } from '../content/copy.ts';
import { getSite } from '../content/site.ts';
import { ordinal } from '../text/ordinal.ts';
import { fill } from '../text/template.ts';

/** Bump when the share image changes: link previews (WhatsApp, X, iMessage) cache by URL (D-126). */
const SHARE_IMAGE_VERSION = 'v=2';

export interface PageMetadataInput {
  /** Page title; omit on the landing page to keep the root default title. */
  title?: string;
  /** OpenGraph title when `title` is omitted (e.g. the site name on `/`). */
  ogTitle?: string;
  description: string;
  path: string;
  /** Optional route-specific OG/Twitter image path (e.g. `/og/surah-18.jpg`, D-144). */
  image?: string | undefined;
  robots?: Metadata['robots'];
}

/**
 * Builds per-page metadata with matching canonical URL, OpenGraph and Twitter fields.
 * Next.js shallow-merges `openGraph` per route, so `siteName`, `type`, `locale` and `images` are set here too.
 */
export function pageMetadata({
  title,
  ogTitle,
  description,
  path,
  image,
  robots,
}: PageMetadataInput): Metadata {
  const openGraphTitle = title ?? ogTitle;
  const shareAlt = copy('seo.shareImageAlt');
  const ogUrl = `${image ?? '/opengraph-image.jpg'}?${SHARE_IMAGE_VERSION}`;
  const twitterUrl = `${image ?? '/twitter-image.jpg'}?${SHARE_IMAGE_VERSION}`;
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
      images: [{ url: ogUrl, width: 1200, height: 630, alt: shareAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      ...(openGraphTitle === undefined ? {} : { title: openGraphTitle }),
      description,
      images: [{ url: twitterUrl, alt: shareAlt }],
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
