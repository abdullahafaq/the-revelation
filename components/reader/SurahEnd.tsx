'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { goalProgress } from '@/lib/goals/goal';
import { profileHref } from '@/lib/profile/tab';
import type { Goal } from '@/lib/progress/types';
import type { ReaderCopy, ReaderData, SurahLink } from '@/lib/reader/types';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import { EndRoad } from './EndRoad';
import { GoalCard } from './GoalCard';
import styles from './SurahEnd.module.css';

interface SurahEndProps {
  data: ReaderData;
  t: ReaderCopy;
  read: Record<number, string>;
  goal: Goal | null;
  reciterName: string;
  /** Called when a quarter of the block is on screen (board reachEnd); true once it counted. */
  onReached(): boolean;
  onUndo(): void;
  onInfo(): void;
  onStory(): void;
  /** Opens the sheet on the surah's first verse (board: "Tafsir of the surah", "Reflections"). */
  onVerseSheet(tab: 'tafsir' | 'reflections'): void;
}

/** How much of the block must show before the surah counts as finished (board: 0.25). */
const REACHED = 0.25;

/** Board §8: the end of the surah, its place on the road, where to go next, and the goal. */
export function SurahEnd({
  data,
  t,
  read,
  goal,
  reciterName,
  onReached,
  onUndo,
  onInfo,
  onStory,
  onVerseSheet,
}: SurahEndProps) {
  const s = t.surah;
  const { surah, era, neighbours } = data;
  const section = useRef<HTMLElement>(null);
  const isRead = read[surah.number] !== undefined;
  const reached = useRef(onReached);
  reached.current = onReached;

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && reached.current()) observer.disconnect();
      },
      // Several thresholds, so it asks again as the reader scrolls on, not only when crossing 25%.
      { threshold: [REACHED, 0.5, 0.75, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stop = (link: SurahLink | null) =>
    link ? { number: link.number, name: link.name, read: read[link.number] !== undefined } : null;
  const eraRead = era.surahs.filter((n) => read[n] !== undefined).length;
  const lastOfEra = era.surahs.at(-1) === surah.number;
  const sign = lastOfEra && era.next ? fill(s.roadSign, { era: era.next.title, year: era.next.year }) : null;

  const cards: {
    href: string;
    kicker: string;
    title: string;
    sub: string;
    line: string | null;
    next: boolean;
    aria: string;
  }[] = [];
  if (neighbours.nextRevealed) {
    const n = neighbours.nextRevealed;
    cards.push({
      href: `/quran/${n.number}`,
      kicker: s.keepNextRevelationKicker,
      title: n.name,
      sub: fill(s.keepNextRevelationSub, { ordinal: ordinal(n.revealed), meaning: n.meaning }),
      line: n.line,
      next: true,
      aria: fill(s.keepNextRevelationAria, { surah: n.name }),
    });
  }
  if (neighbours.nextMushaf) {
    const n = neighbours.nextMushaf;
    cards.push({
      href: `/quran/${n.number}`,
      kicker: s.keepNextMushafKicker,
      title: fill(s.nameNumber, { name: n.name, n: n.number }),
      sub: fill(s.keepNextMushafSub, { meaning: n.meaning, n: n.versesCount }),
      line: n.line,
      next: false,
      aria: fill(s.keepNextMushafAria, { surah: n.name }),
    });
  }
  if (neighbours.previousRevealed) {
    const n = neighbours.previousRevealed;
    cards.push({
      href: `/quran/${n.number}`,
      kicker: s.keepPreviousKicker,
      title: n.name,
      sub: fill(s.keepNextRevelationSub, { ordinal: ordinal(n.revealed), meaning: n.meaning }),
      line: n.line,
      next: false,
      aria: fill(s.keepPreviousAria, { surah: n.name }),
    });
  }

  const showGoal = goal !== null && goal.kind !== 'own';
  return (
    <section ref={section} className={styles.end} aria-label={fill(s.endAria, { surah: surah.name })}>
      <div className={styles.done}>
        <svg aria-hidden="true" viewBox="0 0 52 52" className={styles.check} data-read={isRead || undefined}>
          <circle cx="26" cy="26" r="24" className={styles.ring} />
          <path d="M16 27 L23 34 L37 19" className={styles.tick} />
        </svg>
        <h2 className={styles.title}>
          {fill(isRead ? s.endTitleFinished : s.endTitleUnfinished, { surah: surah.name })}
        </h2>
        <EndRoad
          prev={stop(neighbours.previousRevealed)}
          here={{ number: surah.number, name: surah.name, read: isRead }}
          next={stop(neighbours.nextRevealed)}
          sign={sign}
          flowing={isRead}
        />
        <p className={styles.roadLine}>
          {fill(isRead ? s.roadLineRead : s.roadLineUnread, {
            era: era.title,
            read: eraRead,
            total: era.surahs.length,
          })}
        </p>
        {isRead ? (
          <button type="button" className={styles.undo} onClick={onUndo}>
            {s.undoButton}
          </button>
        ) : null}
      </div>

      <div className={styles.group}>
        <h3 className={styles.eyebrow}>{s.keepReadingEyebrow}</h3>
        <div className={styles.cards} style={{ ['--cards' as string]: cards.length }}>
          {cards.map((card) => (
            <Link
              key={card.href + card.kicker}
              href={card.href}
              className={styles.card}
              aria-label={card.aria}
            >
              <span className={styles.kicker}>
                {card.kicker}
                {card.next ? <span className={styles.pill}>{s.keepNextPill}</span> : null}
              </span>
              <span className={styles.cardTitle}>{card.title}</span>
              <span className={styles.sub}>{card.sub}</span>
              {card.line ? <span className={styles.line}>{card.line}</span> : null}
            </Link>
          ))}
        </div>
      </div>

      {data.aroundSameTime.length > 0 ? (
        <div className={styles.group}>
          <h3 className={styles.eyebrow}>{s.aroundSameTimeEyebrow}</h3>
          <div className={styles.aroundGrid}>
            {data.aroundSameTime.map((item) => (
              <Link key={item.number} href={`/quran/${item.number}`} className={styles.aroundCard}>
                <div className={styles.aroundThumbWrap}>
                  {/* biome-ignore lint/performance/noImgElement: static painted scenes from public/images/scenes/. */}
                  <img
                    src={item.imageSrc}
                    alt=""
                    className={styles.aroundThumb}
                    style={item.imageFocal ? { objectPosition: item.imageFocal } : undefined}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className={styles.aroundBody}>
                  <span className={styles.aroundEra}>
                    {item.place === 'makkah' ? s.placeMakkah : s.placeMadinah}
                  </span>
                  <span className={styles.aroundName}>{item.name}</span>
                  {item.line ? <span className={styles.aroundLine}>{item.line}</span> : null}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.group}>
        <h3 className={styles.eyebrow}>{s.exploreEyebrow}</h3>
        <div className={styles.explore}>
          <Button variant="glass" size="sm" onClick={onInfo}>
            {s.exploreSurahInfo}
          </Button>
          {data.story.behind.length > 0 ? (
            <Button variant="glass" size="sm" onClick={onStory}>
              {s.exploreStory}
            </Button>
          ) : null}
          <Button variant="glass" size="sm" onClick={() => onVerseSheet('tafsir')}>
            {s.exploreTafsir}
          </Button>
          <Button variant="glass" size="sm" onClick={() => onVerseSheet('reflections')}>
            {s.exploreReflections}
          </Button>
        </div>
      </div>

      {showGoal ? (
        <GoalCard
          t={s}
          goal={goal}
          progress={goalProgress(goal, read, new Date())}
          adjustHref={profileHref('goal')}
        />
      ) : null}

      <footer className={styles.credits}>
        <span>{fill(s.credits, { translation: data.translationName, reciter: reciterName })}</span>
        <span className={styles.draftRow}>
          <a href={data.reportHref} className={styles.report}>
            {s.reportErrorLink}
          </a>
        </span>
      </footer>
    </section>
  );
}
