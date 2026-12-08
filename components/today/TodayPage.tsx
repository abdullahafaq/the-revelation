'use client';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { todayClock } from '@/lib/today/period';
import { parsePreview, type TodayPreview } from '@/lib/today/preview';
import type { TodayCopy, TodayData } from '@/lib/today/types';
import { useContinueSnippet } from '@/lib/today/use-continue-snippet';
import { dayView, type Progress, progressView } from '@/lib/today/view';
import { ContinueCard } from './ContinueCard';
import { FeelingsCard } from './FeelingsCard';
import { JournalCard } from './JournalCard';
import { JourneyCard } from './JourneyCard';
import { ReadingCard } from './ReadingCard';
import { SeasonCard } from './SeasonCard';
import { StoryOfDay } from './StoryOfDay';
import styles from './TodayPage.module.css';

const PERIOD_ATTR = 'data-today-period';
const GREETING_ATTR = 'data-today-greeting';
const READY_ATTR = 'data-today-ready';
const TICK_MS = 60_000;

/** A local calendar day, so the date-driven cards change at midnight and not every minute. */
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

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
  const store = useProgress();
  const [now, setNow] = useState<Date | null>(null);
  const [preview, setPreview] = useState<TodayPreview>({});
  const [progress, setProgress] = useState<Progress | null>(null);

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
      setNow((previous) => (previous && dayKey(previous) === dayKey(date) ? previous : date));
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
    };
  }, [data.content]);

  useEffect(() => {
    let live = true;
    void Promise.all([
      store.getReadSurahs(),
      store.getLastSession(),
      store.getGoal(),
      store.getLatestNote(),
    ]).then(([read, last, goal, note]) => {
      if (live) setProgress({ read, last, goal, note });
    });
    return () => {
      live = false;
    };
  }, [store]);

  const day = useMemo(
    () => (now ? dayView(data, t.today, now, preview.season) : null),
    [data, t.today, now, preview.season],
  );
  const mine = useMemo(
    () => (now && progress ? progressView(data, t.today, now, progress, preview.season) : null),
    [data, t.today, now, progress, preview.season],
  );
  const snippet = useContinueSnippet(progress?.last ?? null);
  const showContinue = mine?.continueReading ?? null;

  return (
    <div className={`${styles.body} ${surahNameFont.variable}`}>
      <div className={styles.bento}>
        <ReadingCard
          view={mine?.reading ?? null}
          storyLabel={t.today.readingStoryLink}
          startLabel={t.today.startReadingButton}
        />
        {showContinue ? (
          <ContinueCard
            view={showContinue}
            snippet={snippet}
            heading={t.today.continueHeading}
            button={t.today.continueButton}
            quote={t.today.snippetQuote}
          />
        ) : null}
        <JourneyCard view={mine?.journey ?? null} index={showContinue ? 2 : 1} />
      </div>

      {day?.season ? <SeasonCard view={day.season} image={data.seasonImage} /> : null}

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
