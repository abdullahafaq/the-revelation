'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Verse } from '@/lib/qf/types';
import {
  formatCleanStatLabel,
  formatSessionDuration,
  formatSlipReason,
  formatSummaryTitle,
} from '@/lib/recite/summary';
import type { PracticePassage, PracticeSummary, ReciteSurahMeta } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './PracticeSummaryCard.module.css';

interface PracticeSummaryCardProps {
  surah: ReciteSurahMeta;
  summary: PracticeSummary;
  verses: Verse[];
  copy: Record<string, string>;
  onPractiseSlips(passage: PracticePassage): void;
  onDone(): void;
}

/**
 * Veiled-text session summary in the Moment layout over the surah's painting:
 * gold kicker, display serif outcome title, three stat blocks, and tappable review list
 * with Arabic excerpts and plain-English slip reasons.
 */
export function PracticeSummaryCard({
  surah,
  summary,
  verses,
  copy,
  onPractiseSlips,
  onDone,
}: PracticeSummaryCardProps) {
  const reducedMotion = useReducedMotion();
  const { status: accountStatus } = useAccount();
  const progress = useProgress();
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The session ends wherever the reciter had scrolled to; the results start at the top, and focus
  // follows them so a keyboard or screen-reader user lands on the outcome.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const signedIn = accountStatus === 'signed-in';
  const verseByNumber = useMemo(() => new Map(verses.map((v) => [v.number, v])), [verses]);

  const kicker = fill(copy.summaryKicker ?? 'SESSION · {surah} {from}–{to}', {
    surah: surah.name,
    from: summary.fromAyah,
    to: summary.toAyah,
  });
  const title = formatSummaryTitle(summary, copy);
  const cleanLabel = formatCleanStatLabel(summary.cleanCount, copy);
  const durationLabel = formatSessionDuration(summary.elapsedSeconds);

  const handleSaveQuranId = async () => {
    if (!signedIn || saveState === 'saving' || saveState === 'saved') return;
    setSaveState('saving');
    try {
      await progress.saveSession({
        surah: summary.surah,
        ayah: summary.furthestAyah,
        at: new Date().toISOString(),
      });
      for (const ayah of summary.reviewAyahs) {
        await progress.setBookmark(`${summary.surah}:${ayah}`, true);
      }
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  return (
    <motion.section
      className={styles.wrap}
      aria-label={copy.summaryEyebrow}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.44, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className={styles.eyebrow}>{kicker}</p>
      <h1 ref={headingRef} tabIndex={-1} className={styles.headline}>
        {title}
      </h1>

      <dl className={styles.stats}>
        <div className={styles.stat}>
          <dd className={styles.statNum}>{summary.cleanCount}</dd>
          <dt className={styles.statLabel}>{cleanLabel}</dt>
        </div>
        <div className={styles.stat}>
          <dd className={styles.statNum}>{summary.reviewAyahs.length}</dd>
          <dt className={styles.statLabel}>{copy.summaryStatReview ?? 'To review'}</dt>
        </div>
        <div className={styles.stat}>
          <dd className={styles.statNum}>{durationLabel}</dd>
          <dt className={styles.statLabel}>{copy.summaryStatTime ?? 'Time'}</dt>
        </div>
      </dl>

      {summary.reviewDetails.length > 0 ? (
        <div className={styles.reviewBlock}>
          <p className={styles.reviewLabel}>{copy.summaryReviewHeading}</p>
          <ul className={styles.reviewList}>
            {summary.reviewDetails.map((item) => {
              const v = verseByNumber.get(item.ayah);
              const excerpt = v
                ? v.words
                    .slice(0, 6)
                    .map((w) => w.text)
                    .join(' ')
                : null;
              const reason = formatSlipReason(item.errorClass, copy);
              return (
                <li key={item.ayah}>
                  <button
                    type="button"
                    className={styles.reviewRow}
                    aria-label={fill(copy.summaryJumpAria ?? 'Practise again from verse {n}', {
                      n: item.ayah,
                    })}
                    onClick={() =>
                      onPractiseSlips({
                        surah: summary.surah,
                        fromAyah: item.ayah,
                        toAyah: summary.toAyah,
                      })
                    }
                  >
                    <span className={styles.medallion}>{item.ayah}</span>
                    <span className={styles.reviewText}>
                      {excerpt ? (
                        <span lang="ar" dir="rtl" className={styles.reviewArabic}>
                          {excerpt}
                        </span>
                      ) : null}
                      <span className={styles.reviewReason}>{reason}</span>
                    </span>
                    <Icon name="arrow" size={16} className={styles.reviewArrow} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {saveState === 'error' ? <p className={styles.saveError}>{copy.summarySaveFailed}</p> : null}

      <div className={styles.actions}>
        {summary.cleanRun ? (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() =>
              onPractiseSlips({
                surah: summary.surah,
                fromAyah: summary.fromAyah,
                toAyah: summary.toAyah,
              })
            }
          >
            <Icon name="repeat" size={16} />
            <span>{copy.summaryPractiseAgain ?? 'Practise again'}</span>
          </button>
        ) : null}
        {summary.cleanRun ? (
          <button type="button" className={styles.secondaryBtn} onClick={onDone}>
            {copy.summaryDone}
          </button>
        ) : (
          <>
            {summary.slipRange ? (
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => summary.slipRange && onPractiseSlips(summary.slipRange)}
              >
                <Icon name="repeat" size={16} />
                <span>{copy.summaryPractiseSlips}</span>
              </button>
            ) : null}

            {signedIn ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={saveState === 'saving' || saveState === 'saved'}
                onClick={handleSaveQuranId}
              >
                <Icon name={saveState === 'saved' ? 'check' : 'bookmark'} size={16} />
                <span>{saveState === 'saved' ? copy.summarySavedQuranId : copy.summarySaveQuranId}</span>
              </button>
            ) : null}

            <button
              type="button"
              className={summary.slipRange ? styles.secondaryBtn : styles.primaryBtn}
              onClick={onDone}
            >
              {copy.summaryDone}
            </button>
          </>
        )}
      </div>
    </motion.section>
  );
}
