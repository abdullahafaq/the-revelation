import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Reader } from '@/components/reader/Reader';
import { copyGroup } from '@/lib/content/copy';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { loadSurah } from '@/lib/reader/load-surah';
import type { ReaderCopy } from '@/lib/reader/types';

// Built from QF content, which may be kept a week at most: re-render every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ surah: string }> };

// Nothing is built at deploy: the build has no QF keys (CI), and `pnpm warm` fills the cache for
// all 114 surahs right after each deploy (D-015, D-031).
export function generateStaticParams(): { surah: string }[] {
  return [];
}

async function surahFrom(params: Props['params']): Promise<number> {
  const n = parseRouteInt((await params).surah, 1, SURAH_COUNT);
  if (n === null) notFound();
  return n;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadSurah(await surahFrom(params));
  return { title: `${data.surah.name} · ${data.surah.meaning}`, description: data.story.line ?? undefined };
}

// The reader's strings travel to the client once, as templates; the client never imports lib/content.
const readerCopy: ReaderCopy = {
  surah: copyGroup('surah'),
  nav: copyGroup('nav'),
  toasts: copyGroup('toasts'),
  common: copyGroup('common'),
};

export default async function SurahPage({ params }: Props) {
  const data = await loadSurah(await surahFrom(params));
  return <Reader key={data.surah.number} data={data} t={readerCopy} />;
}
