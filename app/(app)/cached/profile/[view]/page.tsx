import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AccountRow } from '@/components/account/AccountRow';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { BookmarksTab } from '@/components/profile/BookmarksTab';
import { GoalSetting } from '@/components/profile/GoalSetting';
import { JournalTab } from '@/components/profile/JournalTab';
import { ProfileHero } from '@/components/profile/ProfileHero';
import { ProfileOverview } from '@/components/profile/ProfileOverview';
import { ProfilePage } from '@/components/profile/ProfilePage';
import { SettingsTab } from '@/components/profile/SettingsTab';
import { copy, copyGroup, pageCopy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getLanding } from '@/lib/content/landing';
import { getSite } from '@/lib/content/site';
import { getToday } from '@/lib/content/today';
import { loadChapterSurahs } from '@/lib/profile/load-chapters';
import { loadJournalImages } from '@/lib/profile/load-journal-images';
import { loadOverviewData } from '@/lib/profile/load-overview';
import { loadSettingsData } from '@/lib/profile/load-settings';
import { HIDDEN_PAGES, HIDDEN_PARAM } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import { PREVIEW_PARAM } from '@/lib/today/preview';

// Reached only through the /profile rewrite; proxy.ts 404s this path when asked for directly (D-037).
// Surah names come from QF, which may be kept a week at most: re-render every 6 days (D-023).
// Who is signed in is filled in on the client (`/api/auth/me`); the page reads no cookies or headers.
export const revalidate = 518400;
export const dynamicParams = true;

type Props = { params: Promise<{ view: string }> };

// Nothing is built at deploy (no QF keys in CI); `pnpm warm` requests /profile after a deploy (D-034, D-037).
export function generateStaticParams(): { view: string }[] {
  return [];
}

// A per-reader page, so it stays out of search.
export const metadata: Metadata = pageMetadata({
  title: pageCopy('nav', 'profile'),
  description: copy('profile.metaDescription'),
  path: HIDDEN_PAGES.profile,
  robots: { index: false, follow: false },
});

export default async function Page({ params }: Props) {
  if ((await params).view !== HIDDEN_PARAM) notFound();
  const site = getSite();
  const profile = copyGroup('profile');
  const journey = copyGroup('journey');
  const account = copyGroup('account');
  const here = site.nav.find((item) => item.id === 'profile')?.href ?? '/';
  const quranHref = site.nav.find((item) => item.id === 'quran')?.href ?? '/';
  const todayHref = site.nav.find((item) => item.id === 'today')?.href ?? '/';
  const signInHref = `${getLanding().links.signIn}?next=${encodeURIComponent(here)}`;
  const [chapters, overview, journalImages, settings] = await Promise.all([
    loadChapterSurahs(),
    loadOverviewData(),
    loadJournalImages(),
    loadSettingsData(),
  ]);
  const error = {
    title: copy('common.errorTitle'),
    body: copy('common.errorBody'),
    retry: copy('common.tryAgain'),
  };

  return (
    <ProfilePage
      copy={{
        pageAria: profile.pageAria,
        tabOverview: profile.tabOverview,
        tabJournal: profile.tabJournal,
        tabBookmarks: profile.tabBookmarks,
        tabSettings: profile.tabSettings,
        loading: copy('common.loading'),
      }}
      hero={
        <PaintedHero imageKey={site.heroes.profile} size="short" priority>
          <ProfileHero
            copy={{
              guestName: profile.guestName,
              badgeAria: profile.badgeAria,
              bannerKickerInChapter: profile.bannerKickerInChapter,
              bannerKickerComplete: profile.bannerKickerComplete,
              signedInLine: profile.signedInLine,
              signedOutLine: profile.signedOutLine,
              signInButton: profile.signInButton,
              signOutButton: profile.signOutButton,
            }}
            signOutCopy={{ toastSignedOut: account.toastSignedOut, signOutFailed: account.signOutFailed }}
            signInHref={signInHref}
            quranIdArt={buttonArt('brand.quran-id-button-dark')}
            chapters={chapters}
          />
        </PaintedHero>
      }
      panels={{
        overview: (
          <ProfileOverview
            copy={{
              roadEyebrow: profile.roadEyebrow,
              roadTitle: profile.roadTitle,
              roadTitleComplete: profile.roadTitleComplete,
              roadNext: profile.roadNext,
              roadComplete: profile.roadComplete,
              roadCompleteMushaf: profile.roadCompleteMushaf,
              roadSign: profile.roadSign,
              roadOrderAria: journey.orderAria,
              roadOrderRevelation: profile.roadOrderRevelation,
              roadOrderRevelationShort: journey.modeRevelation,
              roadOrderMushaf: journey.modeMushaf,
              roadMushafPartTitle: journey.partTitle,
              roadTimeMinutes: profile.roadTimeMinutes,
              roadTimeHours: profile.roadTimeHours,
              roadTimeHoursOnly: profile.roadTimeHoursOnly,
              readNextButton: profile.readNextButton,
              openJourneyLink: profile.openJourneyLink,
              statSurahsLabel: profile.statSurahsLabel,
              statSurahsOf: profile.statSurahsOf,
              statSurahsNext: profile.statSurahsNext,
              statSurahsDone: profile.statSurahsDone,
              statJuzLabel: profile.statJuzLabel,
              statJuzOf: profile.statJuzOf,
              statJuzDone: profile.statJuzDone,
              statJuzToGo: profile.statJuzToGo,
              statAyahsLabel: profile.statAyahsLabel,
              statAyahsLine: profile.statAyahsLine,
              statReflectionsLabel: profile.statReflectionsLabel,
              statReflectionsLine: profile.statReflectionsLine,
              reflectionsFailed: profile.reflectionsFailed,
              chaptersHeading: profile.chaptersHeading,
              chapterAria: profile.chapterAria,
              balanceEmpty: profile.balanceEmpty,
              balanceLine: profile.balanceLine,
              balanceMostlyMakkan: profile.balanceMostlyMakkan,
              balanceMostlyMadani: profile.balanceMostlyMadani,
              balanceEven: profile.balanceEven,
              weekHeading: profile.weekHeading,
              weekCountRolling: profile.weekCountRolling,
              weekCountRollingOne: profile.weekCountRollingOne,
              weekCountThisWeek: profile.weekCountThisWeek,
              weekCountThisWeekOne: profile.weekCountThisWeekOne,
              weekEmptyRolling: profile.weekEmptyRolling,
              weekEmpty: profile.weekEmpty,
              weekAriaSurahs: profile.weekAriaSurahs,
              weekRangeRolling: profile.weekRangeRolling,
              weekRangeThisWeek: profile.weekRangeThisWeek,
              weekDayLetters: profile.weekDayLetters,
              latestReflectionEyebrow: profile.latestReflectionEyebrow,
              allReflectionsLink: profile.allReflectionsLink,
              reflectEmptyText: profile.reflectEmptyText,
              reflectFirstButton: profile.reflectFirstButton,
              reflectionMeta: profile.reflectionMeta,
              reflectionQuote: profile.reflectionQuote,
            }}
            yearCopy={{
              yearHeading: profile.yearHeading,
              yearAria: profile.yearAria,
              previousYearAria: profile.previousYearAria,
              nextYearAria: profile.nextYearAria,
              yearLine: profile.yearLine,
              yearLineOneDay: profile.yearLineOneDay,
              heatmapAria: profile.heatmapAria,
              heatmapHint: profile.heatmapHint,
              heatmapLess: profile.heatmapLess,
              heatmapMore: profile.heatmapMore,
              heatmapTipRead: profile.heatmapTipRead,
              heatmapTipYouRead: profile.heatmapTipYouRead,
              heatmapTipNone: profile.heatmapTipNone,
              heatmapTipAyahs: profile.heatmapTipAyahs,
              heatmapTipMinutes: profile.heatmapTipMinutes,
              heatmapFailed: profile.heatmapFailed,
              selectedDayRead: profile.selectedDayRead,
              selectedDayYouRead: profile.selectedDayYouRead,
              selectedDayNone: profile.selectedDayNone,
              selectedDayAyahs: profile.selectedDayAyahs,
              selectedDayMinutes: profile.selectedDayMinutes,
              selectedDaySurah: profile.selectedDaySurah,
              selectedDayCloseAria: profile.selectedDayCloseAria,
            }}
            data={overview}
            chapters={chapters}
            dateLocale={getToday().dateLocale}
            loadingLabel={copy('common.loading')}
            error={error}
          />
        ),
        journal: (
          <JournalTab
            copy={{
              heading: profile.journalHeading,
              filterAria: profile.journalFilterAria,
              filterAll: profile.journalFilterAll,
              newButton: profile.journalNewButton,
              moreAria: profile.journalMoreAria,
              open: profile.journalOpen,
              menuDelete: profile.journalMenuDelete,
              deleteFailed: profile.journalDeleteFailed,
              meta: profile.journalEntryMeta,
              emptyText: copyGroup('empty').profileJournal,
              emptyAction: profile.reflectFirstButton,
            }}
            names={overview.names}
            dateLocale={getToday().dateLocale}
            order={overview.order}
            images={journalImages}
            loadingLabel={copy('common.loading')}
            error={error}
          />
        ),
        bookmarks: (
          <BookmarksTab
            copy={{
              heading: profile.bookmarksHeading,
              count: profile.bookmarkCount,
              ref: profile.bookmarkRef,
              openLink: profile.bookmarkOpenLink,
              removeAria: profile.bookmarkRemoveAria,
              textFallback: profile.bookmarkTextFallback,
              removeFailed: profile.bookmarkRemoveFailed,
              emptyText: copyGroup('empty').profileBookmarks,
              emptyAction: copyGroup('empty').profileBookmarksAction,
            }}
            folders={copyGroup('folders')}
            names={overview.names}
            quranHref={quranHref}
            loadingLabel={copy('common.loading')}
            error={error}
          />
        ),
        settings: (
          <SettingsTab
            heading={profile.settingsHeading}
            prefs={{
              copy: {
                translation: profile.settingTranslation,
                translationSub: copyGroup('translations').settingSub,
                reciter: profile.settingReciter,
                arabicSize: profile.settingArabicSize,
                arabicSizeValue: profile.settingArabicSizeValue,
                translationSize: profile.settingTranslationSize,
                translationSizeValue: profile.settingTranslationSizeValue,
                wordByWord: profile.settingWordByWord,
                wordByWordSub: profile.settingWordByWordSub,
                readingTheme: profile.settingReadingTheme,
                readingThemeSub: profile.settingReadingThemeSub,
                themeIvory: profile.readingThemeIvory,
                themeNight: profile.readingThemeNight,
              },
              reciters: settings.reciters,
              defaultReciterId: settings.defaultReciterId,
              translations: settings.translations,
              defaultTranslationId: settings.defaultTranslationId,
              arabicSample: settings.arabicSample,
            }}
            preview={{
              heading: profile.previewHeading,
              links: [
                { label: profile.previewRamadanLink, href: `${todayHref}?${PREVIEW_PARAM}=ramadan` },
                { label: profile.previewTimeLink, href: `${todayHref}?${PREVIEW_PARAM}=predawn` },
              ],
            }}
            deleteData={{
              row: profile.deleteDataRow,
              sub: profile.deleteDataSub,
              title: profile.deleteDataTitle,
              counts: profile.deleteDataCounts,
              surahs: profile.deleteDataSurahs,
              surahsOne: profile.deleteDataSurahsOne,
              notes: profile.deleteDataNotes,
              notesOne: profile.deleteDataNotesOne,
              bookmarks: profile.deleteDataBookmarks,
              bookmarksOne: profile.deleteDataBookmarksOne,
              quranIdLine: profile.deleteDataQuranIdLine,
              deleteButton: profile.deleteDataButton,
              keepButton: profile.deleteDataKeep,
              close: copy('common.close'),
              done: profile.deleteDataDone,
            }}
            locale={getToday().dateLocale}
            goal={
              <GoalSetting
                copy={{
                  settingReadingGoal: profile.settingReadingGoal,
                  goalOptionSurah: profile.goalOptionSurah,
                  goalOptionJuz: profile.goalOptionJuz,
                  goalOptionMonths: profile.goalOptionMonths,
                  goalOptionMonthsOne: profile.goalOptionMonthsOne,
                  goalOptionOwn: profile.goalOptionOwn,
                  goalFromQuranId: profile.goalFromQuranId,
                  goalReplaceConfirm: profile.goalReplaceConfirm,
                  goalReplaceButton: profile.goalReplaceButton,
                  goalRemoveConfirm: profile.goalRemoveConfirm,
                  goalRemoveButton: profile.goalRemoveButton,
                  goalKeepButton: profile.goalKeepButton,
                  goalSavedQuranId: profile.goalSavedQuranId,
                  goalSavedDevice: profile.goalSavedDevice,
                  goalSaveFailed: profile.goalSaveFailed,
                  goalConflict: profile.goalConflict,
                  goalTryAgain: profile.goalTryAgain,
                  goalMonthsValue: profile.goalMonthsValue,
                  goalMonthsValueOne: profile.goalMonthsValueOne,
                  goalMonthsLess: profile.goalMonthsLess,
                  goalMonthsMore: profile.goalMonthsMore,
                }}
                loadingLabel={copy('common.loading')}
              />
            }
            account={
              <AccountRow
                copy={account}
                loadingLabel={copy('common.loading')}
                signInHref={signInHref}
                quranIdArt={buttonArt('brand.quran-id-button-dark')}
                credit={{ label: copy('account.dataCredit'), href: site.quranFoundationUrl }}
              />
            }
            loadingLabel={copy('common.loading')}
            error={error}
          />
        ),
      }}
    />
  );
}

/** Only what the button needs, so the images list never reaches the browser. */
function buttonArt(key: string) {
  const { src, width, height } = getImage(key);
  return { src, width, height };
}
