import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StoryPage } from '@/components/story/StoryPage';
import { copy, copyGroup } from '@/lib/content/copy';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import { loadStory } from '@/lib/story/load-story';
import type { StoryCopy } from '@/lib/story/types';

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

export const metadata: Metadata = pageMetadata({
  title: copy('story.metaTitle'),
  description: copy('story.metaDescription'),
  path: HIDDEN_PAGES.story,
});

// Strings travel to the client once, as templates; the client never imports lib/content.
const storyCopy: StoryCopy = {
  story: copyGroup('story'),
  common: copyGroup('common'),
  surah: { playerError: copyGroup('surah').playerError },
};

export default async function Story({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadStory();
  return <StoryPage data={data} t={storyCopy} />;
}
