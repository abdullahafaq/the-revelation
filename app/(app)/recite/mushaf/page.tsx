import type { Metadata } from 'next';
import { MushafClient } from '@/components/recite/MushafClient';
import { copy } from '@/lib/content/copy';
import { parseRouteInt } from '@/lib/quran/route-params';
import { loadMushafData } from '@/lib/recite/load-mushaf-data';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('recite.mushafMetaTitle'),
  description: copy('recite.mushafMetaDescription'),
  path: '/recite/mushaf',
});

export default async function MushafPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadMushafData(), searchParams]);
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const initialPage = rawPage ? parseRouteInt(rawPage, 1, MUSHAF_PAGES) : null;

  return <MushafClient data={data} initialPage={initialPage} />;
}
