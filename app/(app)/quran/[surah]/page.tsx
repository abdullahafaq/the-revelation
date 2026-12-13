import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Reader } from '@/components/reader/Reader';
import { SurahStorySection } from '@/components/reader/SurahStorySection';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, copyGroup } from '@/lib/content/copy';
import { getShortcuts } from '@/lib/content/shortcuts';
import { getSite } from '@/lib/content/site';
import { parseRouteInt, readerHref } from '@/lib/quran/route-params';
import { SURAH_COUNT } from '@/lib/quran/verse-key';
import { loadSurah } from '@/lib/reader/load-surah';
import type { ReaderCopy } from '@/lib/reader/types';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd, surahArticleJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata, surahMetaDescription, surahMetaTitle } from '@/lib/seo/metadata';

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

function surahSeo(data: Awaited<ReturnType<typeof loadSurah>>) {
  const title = surahMetaTitle(data.surah.name, data.surah.number, copy('seo.surahTitle'));
  const description = surahMetaDescription(
    { place: data.surah.place, revealed: data.surah.revealed, line: data.story.line },
    {
      eraMakkan: copy('surah.eraMakkan'),
      eraMadani: copy('surah.eraMadani'),
      withLine: copy('seo.surahDescription'),
      withoutLine: copy('seo.surahDescriptionNoLine'),
    },
  );
  return {
    title,
    description,
    path: readerHref(data.surah.number),
    image: `/og/surah-${data.surah.number}.jpg`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadSurah(await surahFrom(params));
  return pageMetadata(surahSeo(data));
}

// The reader's strings travel to the client once, as templates; the client never imports lib/content.
const readerCopy: ReaderCopy = {
  surah: copyGroup('surah'),
  nav: copyGroup('nav'),
  toasts: copyGroup('toasts'),
  common: copyGroup('common'),
  translations: copyGroup('translations'),
  folders: copyGroup('folders'),
  coachTip: {
    label: copy('onboarding.tipAria'),
    text: copy('onboarding.tipStory'),
    study: copy('onboarding.tipStudy'),
    close: copy('onboarding.tipCloseAria'),
  },
  shortcuts: getShortcuts('reader'),
  ambientShortcuts: getShortcuts('ambient'),
};

export default async function SurahPage({ params }: Props) {
  const data = await loadSurah(await surahFrom(params));
  const site = getSite();
  const { title, description, path } = surahSeo(data);
  return (
    <>
      <JsonLd
        data={[
          surahArticleJsonLd({
            siteName: site.name,
            siteUrl: site.url,
            path,
            headline: title,
            description,
            name: data.surah.name,
            nameArabic: data.surah.nameArabic,
            meaning: data.surah.meaning,
          }),
          breadcrumbJsonLd(site.url, [
            { name: copy('seo.breadcrumbHome'), path: '/' },
            { name: copy('nav.quran'), path: HIDDEN_PAGES.quran },
            { name: data.surah.name, path },
          ]),
        ]}
      />
      <Reader key={data.surah.number} data={data} t={readerCopy} />
      <SurahStorySection data={data} />
    </>
  );
}
