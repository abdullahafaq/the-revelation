import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DateLine } from '@/components/today/DateLine';
import { type HeroPeriod, TodayHero } from '@/components/today/TodayHero';
import { TodayPage } from '@/components/today/TodayPage';
import { copy, copyGroup } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getToday } from '@/lib/content/today';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import { loadToday } from '@/lib/today/load-today';
import { toTodayImage } from '@/lib/today/to-today-image';
import type { TodayCopy } from '@/lib/today/types';

// Reached only through the /today rewrite; proxy.ts 404s this path when asked for directly (D-037).
// Surah names come from QF, which may be kept a week at most: re-render every 6 days (D-023).
// Never reads searchParams: /today and /today?preview=… are one cached entry.
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /today after a deploy (D-034, D-037).
export function generateStaticParams(): { view: string }[] {
  return [];
}

export const metadata: Metadata = pageMetadata({
  title: copy('today.metaTitle'),
  description: copy('today.metaDescription'),
  path: HIDDEN_PAGES.today,
});

// Strings travel to the client once, as templates; the client never imports lib/content.
const todayCopy: TodayCopy = { today: copyGroup('today'), common: copyGroup('common') };

export default async function Today({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const data = await loadToday();
  const content = getToday();
  const periods: HeroPeriod[] = content.periods.map((p) => ({
    id: p.id,
    ink: p.ink,
    image: toTodayImage(getImage(p.scene)),
  }));
  const greetings = content.greetings.map((g) => {
    const text = (todayCopy.today as Record<string, string>)[g.copy];
    if (!text) throw new Error(`Missing copy "today.${g.copy}" (content/today.json greetings)`);
    return text;
  });
  return (
    <>
      <TodayHero
        periods={periods}
        greetings={greetings}
        subtitle={todayCopy.today.heroSubtitle}
        dateLine={
          <DateLine
            locale={content.dateLocale}
            line={todayCopy.today.dateLine}
            hijri={todayCopy.today.hijriDate}
          />
        }
      />
      <TodayPage data={data} t={todayCopy} />
    </>
  );
}
