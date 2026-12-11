import { notFound } from 'next/navigation';
import { getSite } from '@/lib/content/site';
import { getChapter, getVerse } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseVerseKey } from '@/lib/quran/verse-key';

export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** One ayah (Arabic + default translation) by key like `2:255`, for sheets and theme cards. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<Response> {
  const { key } = await params;
  const parsed = parseVerseKey(key);
  if (!parsed || parsed.from !== parsed.to) notFound();
  const meta = getChapterMeta().find((c) => c.number === parsed.surah);
  if (!meta || parsed.from > meta.versesCount) notFound();

  try {
    const [verse, chapter] = await Promise.all([
      getVerse(`${parsed.surah}:${parsed.from}`, {
        translationId: getSite().quran.translationId,
      }),
      getChapter(parsed.surah),
    ]);
    return Response.json(
      {
        key: verse.key,
        surah: parsed.surah,
        ayah: parsed.from,
        surahName: chapter.nameSimple,
        surahArabic: chapter.nameArabic,
        revelationPlace: chapter.revelationPlace,
        arabic: verse.text,
        translation: verse.translation,
      },
      { headers: { 'Cache-Control': BROWSER_CACHE } },
    );
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
