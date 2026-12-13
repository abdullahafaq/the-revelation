import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { type QuestionItem, QuestionsDeck } from '@/components/questions/QuestionsDeck';
import { JsonLd } from '@/components/seo/JsonLd';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { copy, copyGroup } from '@/lib/content/copy';
import { getQuestions } from '@/lib/content/questions';
import { getSite } from '@/lib/content/site';
import { getChapters, getVerse } from '@/lib/qf/content';
import { parseVerseKey } from '@/lib/quran/verse-key';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { breadcrumbJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /questions rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('questions.metaTitle'),
  description: copy('questions.metaDescription'),
  path: HIDDEN_PAGES.questions,
});

export default async function QuestionsPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();

  const site = getSite();
  const content = getQuestions();
  const chapters = await getChapters();
  const chapterByNum = new Map(chapters.map((c) => [c.number, c]));

  const settled = await Promise.allSettled(
    content.items.map(async (item): Promise<QuestionItem | null> => {
      const parsed = parseVerseKey(item.key);
      if (!parsed) return null;
      const chapter = chapterByNum.get(parsed.surah);
      if (!chapter) return null;
      const verse = await getVerse(item.key, { translationId: site.quran.translationId });
      return {
        key: verse.key,
        surah: parsed.surah,
        ayah: parsed.from,
        surahName: chapter.nameSimple,
        place: chapter.revelationPlace,
        theme: item.theme,
        arabic: verse.text,
        translation: verse.translation,
      };
    }),
  );

  const items: QuestionItem[] = settled
    .filter((r): r is PromiseFulfilledResult<QuestionItem | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((v): v is QuestionItem => v !== null);

  const breadcrumb = breadcrumbJsonLd(site.url, [
    { name: copy('seo.breadcrumbHome'), path: '/' },
    { name: copy('nav.explore'), path: HIDDEN_PAGES.explore },
    { name: copy('questions.metaTitle'), path: HIDDEN_PAGES.questions },
  ]);

  return (
    <div className={`${styles.page} ${surahNameFont.variable}`}>
      <JsonLd data={breadcrumb} />
      <PaintedHero imageKey={content.hero} size="feelings" shade="deep" fit="words" priority>
        <div className={styles.head}>
          <p className={styles.arabic} lang="ar" dir="rtl">
            {copy('questions.heroArabic')}
          </p>
          <h1 className={styles.title}>{copy('questions.heroTitle')}</h1>
          <p className={styles.lead}>{copy('questions.heroLead')}</p>
        </div>
      </PaintedHero>
      <QuestionsDeck
        items={items}
        t={copyGroup('questions')}
        playAria={copy('story.playAria')}
        playerError={copy('surah.playerError')}
        defaultReciterId={site.quran.defaultReciterId}
      />
    </div>
  );
}
