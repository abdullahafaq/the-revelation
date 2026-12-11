import { notFound } from 'next/navigation';
import { getSite } from '@/lib/content/site';
import { getVerseTranslations } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseVerseKey } from '@/lib/quran/verse-key';

// Browser-cached for one day, never stored in KV (D-039, D-139).
export const dynamic = 'force-dynamic';

const BROWSER_CACHE = 'public, max-age=86400';

/** One ayah's Arabic + stacked English translations for "Compare translations". */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<Response> {
  const { key } = await params;
  const parsed = parseVerseKey(key);
  if (!parsed || parsed.from !== parsed.to) notFound();
  const meta = getChapterMeta().find((c) => c.number === parsed.surah);
  if (!meta || parsed.from > meta.versesCount) notFound();

  const { compareTranslations, translations } = getSite().quran;
  const nameById = new Map(translations.map((t) => [t.id, t.name]));

  try {
    const result = await getVerseTranslations(`${parsed.surah}:${parsed.from}`, compareTranslations);
    return Response.json(
      {
        key: result.key,
        arabic: result.arabic,
        translations: result.translations.map((t) => ({
          id: t.id,
          name: nameById.get(t.id) ?? `#${t.id}`,
          text: t.text,
        })),
      },
      { headers: { 'Cache-Control': BROWSER_CACHE } },
    );
  } catch (error) {
    if (!(error instanceof QfError)) throw error;
    return Response.json({ error: 'upstream' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
