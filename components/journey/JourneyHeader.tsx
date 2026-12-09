import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { JourneyChapter, JourneyCopy } from '@/lib/journey/types';
import { readerHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import styles from './JourneyHeader.module.css';

interface JourneyHeaderProps {
  chapter: JourneyChapter;
  /** The reader's progress in this chapter, or null until it's known (ruling R2). */
  progress: ProgressGroup | null;
  /** The chapter's first unread surah, for "Continue". */
  next: { number: number; name: string } | null;
  t: JourneyCopy;
}

/**
 * The desktop chapter header over the painting. It renders on the server for chapter 1 with an
 * empty progress bar and a hidden count of the same width, then follows the chapter in view.
 */
export function JourneyHeader({ chapter, progress, next, t }: JourneyHeaderProps) {
  const total = chapter.surahs.length;
  const kicker = fill(total === 1 ? t.journey.chapterKickerOne : t.journey.chapterKicker, {
    id: chapter.id,
    years: chapter.years,
    n: total,
  });
  const read = progress?.read ?? total;
  return (
    <section
      className={styles.header}
      aria-live="polite"
      aria-label={fill(t.journey.chapterAria, { id: chapter.id, title: chapter.title })}
    >
      <img
        src={chapter.calligraphy.src}
        alt={chapter.calligraphy.alt}
        className={styles.calligraphy}
        decoding="async"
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
