import type { Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { JourneyChapter, JourneyCopy } from '@/lib/journey/types';
import { readerHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import styles from './MobileChapterHead.module.css';

interface MobileChapterHeadProps {
  chapter: JourneyChapter;
  /** The reader's progress in this chapter, or null until it's known (ruling R2). */
  progress: ProgressGroup | null;
  /** The chapter's first unread surah, for "Continue". */
  next: { number: number; name: string } | null;
  /** Its place down the road, or null before the road is laid out. */
  top: number | null;
  /** Laid out only to be measured: the road isn't placed yet, and only the first header shows. */
  measuring: boolean;
  t: JourneyCopy;
  headRef: Ref<HTMLElement>;
}

/**
 * A chapter's header on the road down the page (board 68–86), beside the road's bend before the
 * chapter's stops. Its rendered height sets how far the road runs before the first stop.
 */
export function MobileChapterHead({
  chapter,
  progress,
  next,
  top,
  measuring,
  t,
  headRef,
}: MobileChapterHeadProps) {
  const total = chapter.surahs.length;
  const kicker = fill(total === 1 ? t.journey.chapterKickerOne : t.journey.chapterKicker, {
    id: chapter.id,
    years: chapter.years,
    n: total,
  });
  const read = progress?.read ?? total;
  return (
    <section
      ref={headRef}
      className={measuring ? `${styles.head} ${styles.measuring}` : styles.head}
      style={top === null ? undefined : { top }}
      aria-label={fill(t.journey.chapterAria, { id: chapter.id, title: chapter.title })}
    >
      <img
        src={chapter.calligraphy.src}
        alt={chapter.calligraphy.alt}
        className={styles.calligraphy}
        decoding="async"
        loading="lazy"
      />
      <p className={styles.kicker}>{kicker}</p>
      <h2 className={styles.title}>{chapter.title}</h2>
      <p className={styles.line}>
        {chapter.line}
        {chapter.draft ? (
          <>
            {' '}
            <DraftLabel tone="art">{t.common.draftLabel}</DraftLabel>
          </>
        ) : null}
      </p>
      <div className={styles.progress}>
        <span className={progress ? styles.count : `${styles.count} ${styles.pending}`}>
          {fill(t.journey.progress, { read, total })}
        </span>
        <span className={styles.bar} aria-hidden="true">
          <span className={styles.fill} style={{ width: `${progress?.pct ?? 0}%` }} />
        </span>
      </div>
      <div className={styles.actions}>
        {next ? (
          <Button variant="link" tone="art" href={readerHref(next.number)} className={styles.continue}>
            {fill(t.journey.continueLink, { surah: next.name })}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
