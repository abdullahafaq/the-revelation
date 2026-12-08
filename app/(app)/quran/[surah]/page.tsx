import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Reader } from '@/components/reader/Reader';
import { ReaderThemeScript } from '@/components/reader/ReaderThemeScript';
import { copyGroup } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import { parseRouteInt } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { loadSurah } from '@/lib/reader/load-surah';
import type { ReaderCopy } from '@/lib/reader/types';

// Built from QF content, which may be kept a week at most: re-render every 6 days (D-023).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ surah: string }> };

export function generateStaticParams(): { surah: string }[] {
  return getSite().prerenderSurahs.map((n) => ({ surah: String(n) }));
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
  return (
    <>
      <ReaderThemeScript />
      <Reader key={data.surah.number} data={data} t={readerCopy} />
    </>
  );
}
