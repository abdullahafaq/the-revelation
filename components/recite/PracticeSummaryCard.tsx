'use client';

import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { PracticePassage, PracticeSummary, ReciteSurahMeta } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './PracticeSummaryCard.module.css';

interface PracticeSummaryCardProps {
  surah: ReciteSurahMeta;
  summary: PracticeSummary;
  copy: Record<string, string>;
  onPractiseSlips(passage: PracticePassage): void;
  onDone(): void;
}

function formatReviewList(ayahs: number[]): string {
  if (ayahs.length === 0) return '';
  if (ayahs.length === 1) return String(ayahs[0]);
  if (ayahs.length === 2) return `${ayahs[0]} and ${ayahs[1]}`;
  return `${ayahs.slice(0, -1).join(', ')} and ${ayahs.at(-1)}`;
}

/**
 * Veiled-text session summary in the Moment style (no boxed card).
 */
export function PracticeSummaryCard({
  surah,
  summary,
  copy,
  onPractiseSlips,
  onDone,
}: PracticeSummaryCardProps) {
  const reducedMotion = useReducedMotion();
  const { status: accountStatus } = useAccount();
  const progress = useProgress();
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const signedIn = accountStatus === 'signed-in';

  const headline =
    summary.reviewAyahs.length > 0
      ? fill(copy.summaryWithReview ?? '', {
          surah: surah.name,
          from: summary.fromAyah,
          to: summary.toAyah,
          clean: summary.cleanCount,
          verses: formatReviewList(summary.reviewAyahs),
        })
      : summary.cleanCount === 1
        ? fill(copy.summaryCleanOne ?? '', {
            surah: surah.name,
            from: summary.fromAyah,
            to: summary.toAyah,
          })
        : fill(copy.summaryCleanAll ?? '', {
            surah: surah.name,
            from: summary.fromAyah,
            to: summary.toAyah,
            clean: summary.cleanCount,
          });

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
      <p className={styles.eyebrow}>{copy.summaryEyebrow}</p>
      <h2 className={styles.headline}>{headline}</h2>

      {summary.reviewAyahs.length > 0 ? (
        <div className={styles.reviewBlock}>
          <p className={styles.reviewLabel}>{copy.summaryReviewHeading}</p>
          <div className={styles.chips}>
            {summary.reviewAyahs.map((ayah) => (
              <Link key={ayah} href={`/quran/${summary.surah}#ayah-${ayah}`} className={styles.chip}>
                {fill(copy.summaryChip ?? '', { n: ayah })}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {saveState === 'error' ? <p className={styles.saveError}>{copy.summarySaveFailed}</p> : null}

      <div className={styles.actions}>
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
      </div>
    </motion.section>
  );
}
