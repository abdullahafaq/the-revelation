import type { Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { Icon } from '@/components/ui/Icon';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { HeadAction, HeadText } from '@/lib/journey/road-model';
import type { JourneyCopy } from '@/lib/journey/types';
import { fill } from '@/lib/text/template';
import styles from './MobileChapterHead.module.css';

interface MobileChapterHeadProps {
  head: HeadText;
  /** The reader's progress in this chapter or stretch, or null until it's known (ruling R2). */
  progress: ProgressGroup | null;
  /** "Continue" or "Read Juz n", once the reader's progress is known. */
  action: HeadAction | null;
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
  head,
  progress,
  action,
  top,
  measuring,
  t,
  headRef,
}: MobileChapterHeadProps) {
  const { total } = head;
  const read = progress?.read ?? total;
  return (
    <section
      ref={headRef}
      className={measuring ? `${styles.head} ${styles.measuring}` : styles.head}
      style={top === null ? undefined : { top }}
      aria-label={head.aria}
    >
      {head.mark.kind === 'image' ? (
        <img
          src={head.mark.src}
          alt={head.mark.alt}
          className={styles.calligraphy}
          decoding="async"
          loading="lazy"
        />
      ) : (
        <p lang="ar" dir="rtl" className={styles.numerals} aria-hidden="true">
          {head.mark.text}
        </p>
      )}
      <p className={styles.kicker}>{head.kicker}</p>
      <h2 className={styles.title}>{head.title}</h2>
      {head.sub ? <p className={styles.sub}>{head.sub}</p> : null}
      <p className={styles.line}>
        {head.line}
        {head.draft ? (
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
        {head.story ? (
          <Button
            variant="glass"
            size="sm"
            tone="art"
            href={head.story.href}
            icon={<Icon name="play" size={13} />}
            className={styles.watch}
          >
            {head.story.label}
          </Button>
        ) : null}
        {action?.button ? (
          <Button variant="glass" size="sm" tone="art" href={action.href} className={styles.read}>
            {action.label}
          </Button>
        ) : action ? (
          <Button variant="link" tone="art" href={action.href} className={styles.continue}>
            {action.label}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
