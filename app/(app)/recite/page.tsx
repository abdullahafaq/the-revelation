import type { Metadata } from 'next';
import { ReciteClient } from '@/components/recite/ReciteClient';
import { copy, copyGroup } from '@/lib/content/copy';
import { getSearchContent } from '@/lib/content/search';
import { loadReciteData } from '@/lib/recite/load-recite-data';
import { parseReciteParams } from '@/lib/recite/range';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('recite.metaTitle'),
  description: copy('recite.metaDescription'),
  path: '/recite',
});

export default async function RecitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadReciteData(), searchParams]);
  const versesBySurah = new Map(data.surahs.map((s) => [s.number, s.versesCount]));
  const parsed = parseReciteParams(params, (s) => versesBySurah.get(s));

  return (
    <ReciteClient
      data={data}
      displayCopy={{ surah: copyGroup('surah'), close: copy('common.close') }}
      initialMode={parsed.mode}
      initialPassage={parsed.passage}
      surahAliases={getSearchContent().aliases}
    />
  );
}
