'use client';

import { ErrorState } from '@/components/ui/ErrorState';
import { orderPath } from '@/lib/journey/order';
import { doneJuz } from '@/lib/journey/progress';
import { currentChapter, type RoadChapter } from '@/lib/profile/chapter';
import { latestNote } from '@/lib/profile/latest-note';
import type { OverviewData } from '@/lib/profile/load-overview';
import {
  ayahsRead,
  balance,
  chapterProgress,
  isRollingWeek,
  nextUnread,
  percent,
  roadStops,
  roadWindow,
  splitMinutes,
  weekBars,
} from '@/lib/profile/overview';
import { mushafSectionTitle, roadOrderSurahs, roadSigns } from '@/lib/profile/road-order';
import { profileHref } from '@/lib/profile/tab';
import { useOverviewProgress } from '@/lib/profile/use-overview-progress';
import { readingMinutes } from '@/lib/quran/reading-time';
import { noteHref, readerHref } from '@/lib/quran/route-params';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { fill } from '@/lib/text/template';
import { useNarrow } from '@/lib/ui/use-narrow';
import { ChaptersCard } from './ChaptersCard';
import { LatestReflection } from './LatestReflection';
import styles from './ProfileOverview.module.css';
import { ProfileRoad } from './ProfileRoad';
import { OverviewSkeleton } from './ProfileSkeleton';
import { StatCard } from './StatCard';
import { WeekCard } from './WeekCard';
import { YearCard, type YearCardCopy } from './YearCard';

interface OverviewCopy {
  roadEyebrow: string;
  roadTitle: string;
  roadTitleComplete: string;
  roadNext: string;
  roadComplete: string;
  roadCompleteMushaf: string;
  roadSign: string;
  roadOrderAria: string;
  roadOrderRevelation: string;
  roadOrderRevelationShort: string;
  roadOrderMushaf: string;
  roadMushafPartTitle: string;
  roadTimeMinutes: string;
  roadTimeHours: string;
  roadTimeHoursOnly: string;
  readNextButton: string;
  openJourneyLink: string;
  statSurahsLabel: string;
  statSurahsOf: string;
  statSurahsNext: string;
  statSurahsDone: string;
  statJuzLabel: string;
  statJuzOf: string;
  statJuzDone: string;
  statJuzToGo: string;
  statAyahsLabel: string;
  statAyahsLine: string;
  statReflectionsLabel: string;
  statReflectionsLine: string;
  reflectionsFailed: string;
  chaptersHeading: string;
  chapterAria: string;
  balanceEmpty: string;
  balanceLine: string;
  balanceMostlyMakkan: string;
  balanceMostlyMadani: string;
  balanceEven: string;
  weekHeading: string;
  weekCountRolling: string;
  weekCountRollingOne: string;
  weekCountThisWeek: string;
  weekCountThisWeekOne: string;
  weekEmptyRolling: string;
  weekEmpty: string;
  weekAriaSurahs: string;
  weekRangeRolling: string;
  weekRangeThisWeek: string;
  weekDayLetters: string;
  latestReflectionEyebrow: string;
  allReflectionsLink: string;
  reflectEmptyText: string;
  reflectFirstButton: string;
  reflectionMeta: string;
  reflectionQuote: string;
}

interface ProfileOverviewProps {
  copy: OverviewCopy;
  yearCopy: YearCardCopy;
  data: OverviewData;
  chapters: readonly RoadChapter[];
  /** Locale for dates and numbers, from content. */
  dateLocale: string;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

function minutesLabel(copy: OverviewCopy, total: number): string {
  const { hours, minutes } = splitMinutes(total);
  if (hours === 0) return fill(copy.roadTimeMinutes, { n: minutes });
  return minutes === 0
    ? fill(copy.roadTimeHoursOnly, { h: hours })
    : fill(copy.roadTimeHours, { h: hours, m: minutes });
}

/** The Overview tab (board §2 to §6): the road, four stats, the year, the chapters, this week and the latest reflection. */
export function ProfileOverview({
  copy,
  yearCopy,
  data,
  chapters,
  dateLocale,
  loadingLabel,
  error,
}: ProfileOverviewProps) {
  const { reads, notes, retry, retryNotes, setRoadOrder } = useOverviewProgress();
  const narrow = useNarrow();

  if (reads.status === 'loading') {
    return (
      <div role="status" aria-busy="true">
        <span className="visually-hidden">{loadingLabel}</span>
        <OverviewSkeleton />
      </div>
    );
  }
  if (reads.status === 'error') {
    return (
      <div className={styles.grid}>
        <div className={styles.error}>
          <ErrorState title={error.title} body={error.body} retryLabel={error.retry} onRetry={retry} />
        </div>
      </div>
    );
  }

  const { readSurahs, readJuz, roadOrder } = reads.value;
  const notesPending =
    notes.status === 'ready'
      ? undefined
      : notes.status === 'loading'
        ? ('loading' as const)
        : { line: copy.reflectionsFailed, retryLabel: error.retry, onRetry: retryNotes };
  const name = (surah: number) => data.names[surah] ?? '';
  const readCount = Object.keys(readSurahs).length;
  // As Journey's juz road counts them: marked read, or every surah it touches read.
  const juzCount = doneJuz(readSurahs, data.juzs, readJuz).size;
  const activeOrder = roadOrderSurahs(roadOrder, data.order);
  const next = nextUnread(readSurahs, activeOrder);
  const revNext = roadOrder === 'rev' ? next : nextUnread(readSurahs, data.order);
  const ayahs = ayahsRead(readSurahs, data.ayahCounts);
  const ayahTotal = data.ayahCounts.reduce((sum, count) => sum + count, 0);
  const sectionTitle =
    roadOrder === 'rev'
      ? (currentChapter(chapters, readSurahs) ?? '')
      : next === null
        ? ''
        : mushafSectionTitle(next, data.juzs, data.stretches, copy.roadMushafPartTitle);

  const stops = roadStops(roadWindow(activeOrder, next, narrow ? 5 : 8), readSurahs, next).map((stop) => ({
    ...stop,
    // A phone has room for only the current stop's name.
    name: narrow && !stop.current ? '' : name(stop.surah),
  }));
  const signs = roadSigns(roadOrder, stops, chapters, data.juzs, data.stretches, {
    revSign: copy.roadSign,
    mushafPartTitle: copy.roadMushafPartTitle,
  });

  const rows = chapterProgress(chapters, readSurahs, revNext).map((chapter) => ({
    ...chapter,
    count: `${chapter.read}/${chapter.total}`,
    percent: percent(chapter.read, chapter.total),
    aria: fill(copy.chapterAria, {
      n: chapter.number,
      title: chapter.title,
      read: chapter.read,
      total: chapter.total,
    }),
    started: chapter.read > 0,
    done: chapter.total > 0 && chapter.read === chapter.total,
  }));
  const { makkan, madani, lean } = balance(readSurahs, new Set(data.madani));
  const leanNote = {
    makkan: copy.balanceMostlyMakkan,
    madani: copy.balanceMostlyMadani,
    even: copy.balanceEven,
  };
  const balanceNote =
    lean === null ? copy.balanceEmpty : fill(copy.balanceLine, { makkan, madani, note: leanNote[lean] });

  const now = new Date();
  const bars = weekBars(readSurahs, now);
  const rolling = isRollingWeek(now);
  const weekTotal = bars.reduce((sum, bar) => sum + bar.count, 0);
  const weekMax = Math.max(1, ...bars.map((bar) => bar.count));
  const letters = copy.weekDayLetters.split(' ');
  const weekLine =
    weekTotal === 0
      ? rolling
        ? copy.weekEmptyRolling
        : copy.weekEmpty
      : fill(
          weekTotal === 1
            ? rolling
              ? copy.weekCountRollingOne
              : copy.weekCountThisWeekOne
            : rolling
              ? copy.weekCountRolling
              : copy.weekCountThisWeek,
          { n: weekTotal },
        );

  const latest = notes.status === 'ready' ? latestNote(notes.value) : null;
  const nextSurah = next === null ? null : name(next);

  return (
    <div className={styles.grid}>
      <ProfileRoad
        eyebrow={copy.roadEyebrow}
        heading={
          next === null
            ? copy.roadTitleComplete
            : fill(copy.roadTitle, { n: Math.min(114, readCount + 1), chapter: sectionTitle })
        }
        nextLine={
          next === null
            ? roadOrder === 'juz'
              ? copy.roadCompleteMushaf
              : copy.roadComplete
            : fill(copy.roadNext, {
                surah: nextSurah ?? '',
                time: minutesLabel(copy, readingMinutes(data.ayahCounts[next - 1] ?? 0)),
              })
        }
        order={{
          value: roadOrder,
          onChange: setRoadOrder,
          label: copy.roadOrderAria,
          revelationLabel: copy.roadOrderRevelation,
          revelationShortLabel: copy.roadOrderRevelationShort,
          mushafLabel: copy.roadOrderMushaf,
        }}
        read={
          next === null
            ? null
            : { label: fill(copy.readNextButton, { surah: nextSurah ?? '' }), href: readerHref(next) }
        }
        journey={{ label: copy.openJourneyLink, href: orderPath(HIDDEN_PAGES.journey, roadOrder) }}
        stops={stops}
        signs={signs}
        narrow={narrow}
      />
      <StatCard
        label={copy.statSurahsLabel}
        value={String(readCount)}
        of={copy.statSurahsOf}
        line={nextSurah === null ? copy.statSurahsDone : fill(copy.statSurahsNext, { surah: nextSurah })}
        percent={percent(readCount, data.order.length)}
      />
      <StatCard
        label={copy.statJuzLabel}
        value={String(juzCount)}
        of={copy.statJuzOf}
        line={juzCount >= 30 ? copy.statJuzDone : fill(copy.statJuzToGo, { n: 30 - juzCount })}
        percent={percent(juzCount, 30)}
        ring={percent(juzCount, 30)}
      />
      <StatCard
        label={copy.statAyahsLabel}
        value={ayahs.toLocaleString(dateLocale)}
        line={copy.statAyahsLine}
        percent={percent(ayahs, ayahTotal)}
      />
      <StatCard
        label={copy.statReflectionsLabel}
        value={notes.status === 'ready' ? notes.value.length.toLocaleString(dateLocale) : ''}
        line={notesPending && notesPending !== 'loading' ? notesPending.line : copy.statReflectionsLine}
        pending={notesPending}
      />
      <YearCard
        copy={yearCopy}
        readSurahs={readSurahs}
        ayahCounts={data.ayahCounts}
        names={data.names}
        dateLocale={dateLocale}
        loadingLabel={loadingLabel}
        retryLabel={error.retry}
      />
      <ChaptersCard heading={copy.chaptersHeading} rows={rows} note={balanceNote} />
      <WeekCard
        heading={copy.weekHeading}
        line={weekLine}
        ariaLabel={fill(copy.weekAriaSurahs, {
          range: rolling ? copy.weekRangeRolling : copy.weekRangeThisWeek,
          values: bars.map((bar) => bar.count).join(', '),
        })}
        days={bars.map((bar) => ({
          letter: letters[bar.weekday] ?? '',
          count: bar.count,
          ratio: bar.count / weekMax,
          today: bar.today,
        }))}
      />
      <LatestReflection
        eyebrow={copy.latestReflectionEyebrow}
        note={
          latest
            ? {
                text: fill(copy.reflectionQuote, { text: latest.note.text }),
                meta: fill(copy.reflectionMeta, {
                  surah: name(latest.surah),
                  key: latest.note.key,
                  date: new Date(latest.note.updatedAt).toLocaleDateString(dateLocale, {
                    day: 'numeric',
                    month: 'long',
                  }),
                }),
                href: noteHref(latest.surah, latest.ayah),
              }
            : null
        }
        allLink={{ label: copy.allReflectionsLink, href: profileHref('journal') }}
        empty={{
          text: copy.reflectEmptyText,
          label: copy.reflectFirstButton,
          href: readerHref(next ?? 1),
        }}
        pending={notesPending}
      />
    </div>
  );
}
