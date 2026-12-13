'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { localDay } from '@/lib/profile/overview';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { readPracticeLog, type SurahSlipGroup, slipsBySurah } from '@/lib/recite/practice-log';
import { fill } from '@/lib/text/template';
import { todayClock } from '@/lib/today/period';
import { parsePreview, type TodayPreview } from '@/lib/today/preview';
import { hideRevise, isReviseHidden } from '@/lib/today/revise-hidden';
import { todaySeason } from '@/lib/today/season';
import { pickSomewhereNew } from '@/lib/today/somewhere-new';
import type { TodayCopy, TodayData } from '@/lib/today/types';
import { useContinueSnippet } from '@/lib/today/use-continue-snippet';
import { dayView, type Progress, progressView, surahOf } from '@/lib/today/view';
import { ContinueCard, ContinueSkeleton } from './ContinueCard';
import { FeelingsCard } from './FeelingsCard';
import { JournalCard } from './JournalCard';
import { JourneyCard } from './JourneyCard';
import { ReadingCard } from './ReadingCard';
import { ReviseTodayCard } from './ReviseTodayCard';
import { SeasonCard } from './SeasonCard';
import { StoryOfDay } from './StoryOfDay';
import styles from './TodayPage.module.css';

const PERIOD_ATTR = 'data-today-period';
const GREETING_ATTR = 'data-today-greeting';
const REVISE_ATTR = 'data-today-revise';
const READY_ATTR = 'data-today-ready';
const TICK_MS = 60_000;

function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface TodayPageProps {
  data: TodayData;
  t: TodayCopy;
}

/**
 * Today's client island. The page is one cached entry for days, so the hour, the season, the
 * reading and the journal are all worked out here, after hydration, from the same pure rules the
 * tests pin. The server's HTML is the neutral state: skeleton cards and no date.
 */
export function TodayPage({ data, t }: TodayPageProps) {
  const router = useRouter();
  const store = useProgress();
  const [now, setNow] = useState<Date | null>(null);
  const [preview, setPreview] = useState<TodayPreview>({});
  const [progress, setProgress] = useState<Progress | null>(null);
  const [openedPositions, setOpenedPositions] = useState<Record<number, number>>({});
  const bento = useRef<HTMLDivElement>(null);
  const [topSlip, setTopSlip] = useState<SurahSlipGroup | null>(null);

  // Before paint, on a full load (after the pre-paint script) and on client navigation alike, so
  // the hero never shows another time of day first. Only then is the cross-fade switched on.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const chosen = parsePreview(window.location.search);
    const apply = () => {
      const date = new Date();
      const clock = todayClock(date, data.content, chosen.period);
      if (root.getAttribute(PERIOD_ATTR) !== clock.period) root.setAttribute(PERIOD_ATTR, clock.period);
      if (root.getAttribute(GREETING_ATTR) !== String(clock.greeting)) {
        root.setAttribute(GREETING_ATTR, String(clock.greeting));
      }
      // One `now` per local day: the date-driven cards change at midnight and not every minute.
      setNow((previous) => (previous && localDay(previous) === localDay(date) ? previous : date));
    };
    setPreview(chosen);
    apply();
    const frame = window.requestAnimationFrame(() => root.setAttribute(READY_ATTR, ''));
    const timer = window.setInterval(apply, TICK_MS);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      root.removeAttribute(PERIOD_ATTR);
      root.removeAttribute(GREETING_ATTR);
      root.removeAttribute(READY_ATTR);
      root.removeAttribute(REVISE_ATTR);
    };
  }, [data.content]);

  // Before paint too, so the card takes the space the pre-paint script held for it. Follows the
  // local day, so "Not today" ends at midnight on an open page.
  useLayoutEffect(() => {
    if (now === null) return;
    const hidden = isReviseHidden(deviceStorage(), now);
    setTopSlip(hidden ? null : (slipsBySurah(readPracticeLog())[0] ?? null));
  }, [now]);

  useEffect(() => {
    let live = true;
    // Each account read falls back on its own, so one failing Quran ID call never costs the page the rest.
    void Promise.all([
      store.getReadSurahs(),
      store.getLastSession().catch(() => null),
      store.getGoal(),
      store.getLatestNote().catch(() => null),
      store.getSurahPositions().catch(() => ({})),
    ]).then(([read, last, goal, note, positions]) => {
      if (live) {
        setProgress({ read, last, goal, note });
        setOpenedPositions(positions);
      }
    });
    return () => {
      live = false;
    };
  }, [store]);

  // Worked out once a day and shared: Ramadan's countdown can walk most of a year of dates.
  const season = useMemo(
    () => (now ? todaySeason(now, data.content.countdownDays, preview.season) : null),
    [now, data.content.countdownDays, preview.season],
  );
  const day = useMemo(
    () => (now && season ? dayView(data, t.today, now, season) : null),
    [data, t.today, now, season],
  );
  const mine = useMemo(
    () => (now && season && progress ? progressView(data, t.today, now, progress, season) : null),
    [data, t.today, now, season, progress],
  );
  const continueView = mine?.continueReading ?? null;
  const snippet = useContinueSnippet(continueView ? (mine?.session ?? null) : null);
  // While progress loads, the side column holds a Continue placeholder; with no Continue card, the
  // reading card stops spanning two rows so the bento has no hole.
  const loading = mine === null;
  const hasContinue = loading || continueView !== null;

  const openedSet = useMemo(() => {
    const set = new Set<number>();
    if (progress) {
      for (const k of Object.keys(progress.read)) set.add(Number(k));
    }
    for (const k of Object.keys(openedPositions)) set.add(Number(k));
    return set;
  }, [progress, openedPositions]);

  const chaptersWithSurahs = useMemo(() => {
    const byId = new Map<number, number[]>();
    for (const n of data.revelationOrder) {
      const ch = surahOf(data, n).chapter;
      const list = byId.get(ch) ?? [];
      list.push(n);
      byId.set(ch, list);
    }
    return data.chapters.map((c) => ({ surahs: byId.get(c.id) ?? [] }));
  }, [data]);

  const hasSomewhereNew = useMemo(
    () => progress !== null && pickSomewhereNew(chaptersWithSurahs, openedSet, () => 0) !== null,
    [progress, chaptersWithSurahs, openedSet],
  );

  return (
    <div className={`${styles.body} ${surahNameFont.variable}`}>
      <div className={styles.lead}>
        {topSlip ? (
          <ReviseTodayCard
            kicker={t.today.reviseTodayKicker}
            line={fill(topSlip.keys.length === 1 ? t.today.reviseTodayOne : t.today.reviseTodayMany, {
              n: topSlip.keys.length,
              surah: surahOf(data, topSlip.surah).name,
            })}
            actionLabel={t.today.reviseTodayAction}
            href={`/recite?mode=practise&surah=${topSlip.surah}&from=${topSlip.minAyah}&to=${topSlip.maxAyah}`}
            dismissLabel={t.today.reviseTodayDismiss}
            onDismiss={() => {
              hideRevise(deviceStorage(), new Date());
              setTopSlip(null);
              // The pressed button is gone: focus goes to the next thing to do, not back to the page's top.
              bento.current?.querySelector('a')?.focus({ preventScroll: true });
            }}
          />
        ) : now === null ? (
          <div className={styles.reviseSpace} aria-hidden="true" />
        ) : null}
        <div className={styles.bento} ref={bento}>
          <ReadingCard
            view={mine?.reading ?? null}
            tall={hasContinue}
            storyLabel={t.today.readingStoryLink}
          />
          {continueView ? (
            <ContinueCard
              view={continueView}
              snippet={snippet}
              heading={t.today.continueHeading}
              button={t.today.continueButton}
              quote={t.today.snippetQuote}
            />
          ) : loading ? (
            <ContinueSkeleton />
          ) : null}
          <JourneyCard view={mine?.journey ?? null} index={hasContinue ? 2 : 1} />
        </div>
        {/* Its row is held while progress loads; it closes only once every surah has been opened. */}
        {progress === null || hasSomewhereNew ? (
          <div className={styles.somewhereRow}>
            {hasSomewhereNew ? (
              <Button
                variant="link"
                className={styles.somewhere}
                icon={<Icon name="explore" size={16} />}
                onClick={() => {
                  const target = pickSomewhereNew(chaptersWithSurahs, openedSet);
                  if (target !== null) router.push(`/quran/${target}`);
                }}
              >
                {t.today.somewhereNew}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Space is held for the season card until the date is known; it closes only on a day with none. */}
      {day === null ? (
        <div className={styles.seasonSpace} aria-hidden="true" />
      ) : day.season ? (
        <SeasonCard view={day.season} image={data.seasonImage} t={t.today} />
      ) : null}

      <StoryOfDay
        heading={t.today.storyOfDayHeading}
        view={day?.story ?? null}
        linkLabel={t.today.storyOfDayLink}
      />

      <div className={styles.pair}>
        <JournalCard
          view={mine?.journal ?? null}
          heading={t.today.journalHeading}
          empty={t.today.journalEmptyText}
          button={t.today.reflectButton}
        />
        <FeelingsCard
          heading={t.today.feelingsHeading}
          line={t.today.feelingsLine}
          feelings={data.feelings}
        />
      </div>
    </div>
  );
}
