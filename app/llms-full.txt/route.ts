import { getRevelationOrder } from '@/lib/content/revelation-order';
import { getSite } from '@/lib/content/site';
import { getSurahStories } from '@/lib/content/surahs';
import { getChapterMeta } from '@/lib/quran/chapters';
import { buildLlmsFull } from '@/lib/seo/llms';

export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
  const stories = await getSurahStories();
  const body = buildLlmsFull({
    site: getSite(),
    surahs: stories.map((story) => ({ number: story.number, line: story.line })),
    meta: getChapterMeta(),
    order: getRevelationOrder(),
  });
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
