import type { Metadata } from 'next';
import { AllYear } from '@/components/landing/AllYear';
import { BuiltWithCare } from '@/components/landing/BuiltWithCare';
import { ComingSoonIphone } from '@/components/landing/ComingSoonIphone';
import { Hero } from '@/components/landing/Hero';
import { Inside } from '@/components/landing/Inside';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingNav } from '@/components/landing/LandingNav';
import { TwentyThreeYears } from '@/components/landing/TwentyThreeYears';
import { Logo } from '@/components/layout/Logo';
import { JsonLd } from '@/components/seo/JsonLd';
import { copy, pageCopy } from '@/lib/content/copy';
import { getFeelings } from '@/lib/content/feelings';
import { getImage } from '@/lib/content/images';
import { getLanding } from '@/lib/content/landing';
import { getRevelationOrder } from '@/lib/content/revelation-order';
import { buildReportHref, getSite } from '@/lib/content/site';
import { getSurahStory } from '@/lib/content/surahs';
import { getChapter, getVerse } from '@/lib/qf/content';
import { QfError } from '@/lib/qf/errors';
import { getChapterMeta } from '@/lib/quran/chapters';
import { parseVerseKey } from '@/lib/quran/verse-key';
import { landingJsonLd } from '@/lib/seo/json-ld';
import { pageMetadata } from '@/lib/seo/metadata';
import { orderTiles } from '@/lib/ui/orders';
import { makeStars } from '@/lib/ui/stars';
import styles from './page.module.css';

// Hourly, so a QF outage at deploy time heals quickly (D-027); well within QF's one-week limit (D-023).
export const revalidate = 3600;

const siteMeta = getSite();
export const metadata: Metadata = pageMetadata({
  ogTitle: siteMeta.name,
  description: siteMeta.description,
  path: '/',
});

const IDS = {
  inside: 'inside',
  years: 'years',
  allYear: 'all-year',
  trust: 'trust',
  iphone: 'iphone',
  final: 'final',
} as const;
const FOOTER_STAR_SEED = 23;
const FOOTER_STARS = 70;

/** Only a production render after the build throws; the build and `pnpm dev` fall back (D-027). */
const STRICT = process.env.NEXT_PHASE !== 'phase-production-build' && process.env.NODE_ENV === 'production';

/**
 * The demo cards' ayahs come from QF. If QF is down while the site is built, the cards show their
 * quiet fallback until the next hourly render; after that, a failure throws, so the last good
 * page stays cached instead of being replaced by the fallback (D-027).
 */
function sample<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch((error: unknown) => {
    if (STRICT) throw error;
    console.warn(
      `Landing: QF unavailable (${error instanceof QfError ? error.kind : 'error'}); the cards show their fallback until the next render.`,
    );
    return null;
  });
}

function picture(key: string) {
  const image = getImage(key);
  return { src: image.src, portrait: image.portrait, width: image.width, height: image.height };
}

export default async function LandingPage() {
  const site = getSite();
  const landing = getLanding();
  const { translationId } = site.quran;
  const readerKey = parseVerseKey(landing.reader.verse);
  const feelingsAll = await getFeelings();
  const feelings = landing.feelings.flatMap((slug) => feelingsAll.filter((f) => f.slug === slug));

  const [story, readerVerse, readerChapter, everyDayChapter, feelingVerses] = await Promise.all([
    getSurahStory(landing.story.surah),
    sample(getVerse(landing.reader.verse, { translationId })),
    readerKey ? sample(getChapter(readerKey.surah)) : null,
    sample(getChapter(landing.everyDay.surah)),
    Promise.all(feelings.map((f) => sample(getVerse(f.steps[0]?.verses ?? '', { translationId })))),
  ]);

  const chapters = getChapterMeta();
  const revelationOrder = getRevelationOrder();
  const moment = story?.moment;
  const why = story?.behind[0];
  const reportHref = buildReportHref({ context: site.name, path: '/' });
  const everyDayAyahs = chapters[landing.everyDay.surah - 1]?.versesCount ?? 0;
  const signInHref = site.signIn ? landing.links.signIn : null;
  const profileHref = site.nav.find((item) => item.id === 'profile')?.href ?? landing.links.openApp;

  return (
    <>
      <JsonLd data={landingJsonLd(site)} />
      <LandingNav
        logo={<Logo name={site.name} tone="light" size={32} />}
        logoLabel={copy('landing.logoAria')}
        navLabel={copy('landing.navAria')}
        menuLabel={copy('landing.menuAria')}
        insideId={IDS.inside}
        links={{
          howItWorks: copy('landing.navHowItWorks'),
          openApp: { label: copy('landing.navOpenApp'), href: landing.links.openApp },
          signIn: signInHref ? { label: copy('landing.navSignIn'), href: signInHref } : null,
          profile: { label: pageCopy('nav', 'profile'), href: profileHref },
        }}
      />
      <main id="main" tabIndex={-1} className={styles.main}>
        <Hero nextId={IDS.inside} />
        <Inside
          id={IDS.inside}
          yearsId={IDS.years}
          copy={{
            eyebrow: copy('landing.insideEyebrow'),
            heading: copy('landing.insideHeading'),
            emphasis: copy('landing.insideHeadingEmphasis'),
            lead: copy('landing.insideLead'),
            begin: copy('landing.beginReadingButton'),
            seeHow: copy('landing.seeHowItWorksButton'),
            signInNote: copy('landing.signInNote'),
            signedInNote: copy('account.signedInLine'),
          }}
          beginHref={landing.links.beginReading}
          signInHref={signInHref}
          story={{
            title: copy('landing.storyCardTitle'),
            line: copy('landing.storyCardLine'),
            image: picture(landing.story.image),
            steps: moment
              ? [
                  {
                    kicker: copy('landing.storyStepWhenWhereKicker'),
                    title: landing.story.title.replace('{year}', moment.year),
                    text: copy('landing.storyStepWhenWhereText', { stage: moment.stage }),
                  },
                  {
                    kicker: copy('landing.storyStepHappeningKicker'),
                    title: copy('landing.storyStepHappeningTitle'),
                    text: moment.happening,
                  },
                  ...(why
                    ? [
                        {
                          kicker: copy('landing.storyStepWhyKicker'),
                          title: copy('landing.storyStepWhyTitle'),
                          text: why.text,
                        },
                      ]
                    : []),
                ]
              : [],
            source: why ? copy('landing.storySourceLabel', { source: why.source }) : '',
          }}
          reader={{
            title: copy('landing.readerCardTitle'),
            line: copy('landing.readerCardLine'),
            kicker: copy('landing.readerKicker', {
              name: readerChapter?.nameSimple ?? '',
              key: readerVerse?.key ?? landing.reader.verse,
            }),
            words: readerVerse ? readerVerse.words.map((word) => word.text) : null,
            translation: readerVerse?.translation ?? null,
            unavailable: copy('landing.readerUnavailable'),
            time: copy('landing.readerDemoTime'),
          }}
          orders={{
            title: copy('landing.ordersCardTitle'),
            line: copy('landing.ordersCardLine'),
            tiles: orderTiles(chapters, revelationOrder),
            first: revelationOrder[0] ?? 1,
            labels: {
              group: copy('landing.ordersGroupAria'),
              mushaf: copy('landing.ordersMushafButton'),
              revelation: copy('landing.ordersRevelationButton'),
              tilesInMushaf: copy('landing.ordersTilesAria', {
                order: copy('landing.ordersTilesOrderMushaf'),
              }),
              tilesInRevelation: copy('landing.ordersTilesAria', {
                order: copy('landing.ordersTilesOrderRevelation'),
              }),
              makkah: copy('landing.ordersLegendMakkah'),
              madinah: copy('landing.ordersLegendMadinah'),
              first: copy('landing.ordersCallout'),
            },
          }}
          feelings={{
            title: copy('landing.feelingsCardTitle'),
            line: copy('landing.feelingsCardLine'),
            feelings: feelings.map((feeling, i) => {
              const verse = feelingVerses[i];
              return {
                slug: feeling.slug,
                label: feeling.label,
                href: `/feelings/${feeling.slug}`,
                kicker: copy('landing.feelingsKicker', {
                  feeling: feeling.label,
                  key: verse?.key ?? feeling.steps[0]?.verses ?? '',
                }),
                arabic: verse?.text ?? null,
                translation: verse?.translation ?? null,
              };
            }),
          }}
          wrapped={{
            title: copy('landing.wrappedCardTitle'),
            line: copy('landing.wrappedCardLine'),
            slides: landing.wrapped.map((slide) => ({
              value: slide.value,
              line: pageCopy('landing', slide.line, { prayer: slide.value }),
              image: picture(slide.image),
            })),
          }}
        />
        <TwentyThreeYears
          id={IDS.years}
          heading={copy('landing.yearsEyebrow')}
          timelineLabel={copy('landing.yearsTimelineAria')}
          stops={landing.years.map((stop) => ({
            ...stop,
            image: picture(stop.image),
            markLabel: copy('landing.yearsMarkAria', {
              year: String(stop.year),
              place: stop.place,
              title: stop.title,
            }),
            markLabelCurrent: copy('landing.yearsMarkAriaCurrent', {
              year: String(stop.year),
              place: stop.place,
              title: stop.title,
            }),
          }))}
          stats={landing.stats.map((stat) => ({ value: stat.value, label: pageCopy('landing', stat.label) }))}
          statsSummary={copy('landing.statsSummary')}
          walk={{ label: copy('landing.walkYearsButton'), href: landing.links.walkYears }}
        />
        <AllYear
          id={IDS.allYear}
          eyebrow={copy('landing.allYearEyebrow')}
          heading={copy('landing.allYearHeading')}
          emphasis={copy('landing.ramadanHeading')}
          everyDay={{
            title: copy('landing.everyDayTitle'),
            text: copy('landing.everyDayText'),
            weekdays: copy('landing.weekdays').split(' '),
            surahArabic: everyDayChapter?.nameArabic ?? null,
            surahLine: copy('landing.everyDaySurah', {
              // A non-breaking hyphen keeps a name like Ad-Duhaa whole when the line wraps on a phone.
              name: everyDayChapter?.nameSimple.replaceAll('-', '\u2011') ?? String(landing.everyDay.surah),
            }),
            surahMeta: copy('landing.everyDayMeta', {
              ayahs: String(everyDayAyahs),
              minutes: String(landing.everyDay.minutes),
            }),
          }}
          ramadan={{
            title: copy('landing.inRamadanTitle'),
            text: copy('landing.inRamadanText'),
            nights: landing.ramadan.nights,
            tonight: landing.ramadan.tonight,
          }}
        />
        <BuiltWithCare
          id={IDS.trust}
          eyebrow={copy('landing.trustEyebrow')}
          heading={copy('landing.trustHeading')}
          emphasis={copy('landing.trustHeadingEmphasis')}
          promises={[
            {
              icon: 'verbatim',
              title: copy('landing.trustVerbatimTitle'),
              text: copy('landing.trustVerbatimText'),
            },
            { icon: 'cited', title: copy('landing.trustCitedTitle'), text: copy('landing.trustCitedText') },
            {
              icon: 'reviewed',
              title: copy('landing.trustReviewedTitle'),
              text: copy('landing.trustReviewedText'),
            },
            { icon: 'calm', title: copy('landing.trustCalmTitle'), text: copy('landing.trustCalmText') },
          ]}
          report={{
            prompt: copy('landing.reportPrompt'),
            label: copy('landing.reportLink'),
            href: reportHref,
          }}
        />
        <ComingSoonIphone
          id={IDS.iphone}
          eyebrow={copy('landing.iphoneEyebrow')}
          heading={copy('landing.iphoneHeading')}
          emphasis={copy('landing.iphoneHeadingEmphasis')}
          lead={copy('landing.iphoneLead')}
          pill={copy('landing.iphonePill')}
          time={copy('landing.iphoneTime')}
          screens={landing.iphone.screens.map((key) => {
            const img = getImage(key);
            return { src: img.src, width: img.width, height: img.height, alt: img.alt };
          })}
        />
      </main>
      <LandingFooter
        id={IDS.final}
        painting={picture(landing.footer.painting)}
        word={{ ...picture(landing.footer.word), alt: getImage(landing.footer.word).alt }}
        name={site.name}
        heading={copy('landing.finalHeading')}
        cta={{ label: copy('landing.finalCta'), href: landing.links.openApp }}
        stars={makeStars(FOOTER_STARS, FOOTER_STAR_SEED)}
      />
    </>
  );
}
