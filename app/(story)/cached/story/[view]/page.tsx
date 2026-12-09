import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StorySkeleton } from '@/components/story/StorySkeleton';
import { copy } from '@/lib/content/copy';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { loadStory } from '@/lib/story/load-story';

// Reached only through the /story rewrite; proxy.ts 404s this path when asked for directly (D-037).
// Surah names and the ayahs come from QF, which may be kept a week at most: re-render every 6 days (D-023).
// Never reads searchParams: /story and /story?part=3&step=2 are one cached entry.
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /story after a deploy (D-034, D-037).
export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = {
  title: copy('story.metaTitle'),
  description: copy('story.metaDescription'),
  alternates: { canonical: HIDDEN_PAGES.story },
};

export default async function Story({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  // Task 4 hands the data to the story screens; until then only the load (and its failure) shows.
  await loadStory();
  return <StorySkeleton label={copy('story.loading')} />;
}
