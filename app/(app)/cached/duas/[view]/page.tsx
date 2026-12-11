import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DuaHeader } from '@/components/duas/DuaHeader';
import { DuaReading } from '@/components/duas/DuaReading';
import { DuasHero } from '@/components/duas/DuasHero';
import { DuasList } from '@/components/duas/DuasList';
import { DuasSession } from '@/components/duas/DuasSession';
import { DuasSwitch } from '@/components/duas/DuasSwitch';
import { FeelingsNote } from '@/components/feelings/FeelingsNote';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { copy, copyGroup } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { buildReportHref, getReportTemplate, getSite } from '@/lib/content/site';
import { loadDuas } from '@/lib/duas/load-duas';
import type { DuasCopy } from '@/lib/duas/types';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Reached only through the /duas rewrite; proxy.ts 404s this path when asked for directly (D-036, D-037).
// Built from QF ayahs, which may be kept a week at most: one cached entry, re-rendered every 6 days (D-023, D-047).
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('duas.heroTitle'),
  description: copy('duas.heroLead'),
  path: HIDDEN_PAGES.duas,
});

// The page's strings travel to the client once, as templates; the client never imports lib/content.
const duasCopy: DuasCopy = {
  duas: copyGroup('duas'),
  surah: { playerError: copy('surah.playerError') },
  story: { playAria: copy('story.playAria') },
};

export default async function DuasPage({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadDuas();
  const site = getSite();
  const { src, width, height } = getImage(site.heroes.duasCalligraphy);
  const reportHref = buildReportHref({ context: copy('duas.heroTitle'), path: '/duas' });
  const reportTemplate = getReportTemplate();
  return (
    <DuasSession data={data} t={duasCopy} reciterId={site.quran.defaultReciterId}>
      <div className={`${styles.page} ${surahNameFont.variable}`}>
        <DuasSwitch
          list={
            <>
              <DuasHero
                imageKey={site.heroes.duas}
                calligraphy={{ src, width, height }}
                title={copy('duas.heroTitle')}
                lead={copy('duas.heroLead')}
              />
              <DuasList
                note={
                  <FeelingsNote
                    text={copy('duas.safetyNote')}
                    reportLabel={copy('duas.reportErrorLink')}
                    reportHref={reportHref}
                  />
                }
              />
            </>
          }
          dua={
            <>
              <PaintedHero imageKey={site.heroes.duas} size="dua" pad="tight" priority>
                <DuaHeader />
              </PaintedHero>
              <DuaReading reportTemplate={reportTemplate} siteUrl={site.url} />
            </>
          }
        />
      </div>
    </DuasSession>
  );
}
