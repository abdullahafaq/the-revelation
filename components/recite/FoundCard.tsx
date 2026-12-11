'use client';

import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { Fragment } from 'react';
import { AyahMark } from '@/components/reader/AyahMark';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Verse } from '@/lib/qf/types';
import { resolveHighlight } from '@/lib/recite/state';
import type { ReciteSurahMeta } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './FoundCard.module.css';

interface FoundCardProps {
  surah: ReciteSurahMeta;
  ayahNumber: number;
  verse: Verse | null;
  versesLoading: boolean;
  versesError: boolean;
  activeWord: number | null;
  bookmarked: boolean;
  copy: Record<string, string>;
  onKeepReciting(): void;
  onBookmark(): void;
  onRetryVerses(): void;
  onReset(): void;
  onBack(): void;
}

/**
 * Moment-style veiled layout for a detected verse: left-aligned text directly over the surah's
 * crossfaded painting, with no floating box borders.
 */
export function FoundCard({
  surah,
  ayahNumber,
  verse,
  versesLoading,
  versesError,
  activeWord,
  bookmarked,
  copy,
  onKeepReciting,
  onBookmark,
  onRetryVerses,
  onReset,
  onBack,
}: FoundCardProps) {
  const reducedMotion = useReducedMotion();
  const placeLabel =
    surah.place === 'madinah' ? (copy.placeMadinah ?? 'Madinah') : (copy.placeMakkah ?? 'Makkah');
  const when = [surah.year, surah.stage].filter(Boolean).join(' · ');
  const storyMeta = when
    ? fill(copy.storyMeta ?? '', { place: placeLabel, when, ordinal: surah.ordinal })
    : fill(copy.storyMetaShort ?? '', { place: placeLabel, ordinal: surah.ordinal });
  const storyExcerpt = surah.behindFirst ?? surah.line;

  const key = `${surah.number}:${ayahNumber}`;
  const highlight = verse ? resolveHighlight(verse.words.length, activeWord) : { kind: 'none' as const };

  return (
    <motion.section
      className={styles.wrap}
      aria-label={`${surah.name}, ${ayahNumber}`}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.48, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className={styles.backBtn}
        onClick={onBack}
        aria-label={copy.actionBackToReciteAria}
      >
        <Icon name="left" size={16} />
        <span>{copy.actionBackToRecite}</span>
      </button>
      <p className={styles.kicker}>{fill(copy.foundKicker ?? '', { surah: surah.name, key })}</p>
      <div className={styles.titleRow}>
        <h2 className={styles.title}>{surah.name}</h2>
        <span lang="ar" dir="rtl" className={styles.arabicName}>
          {surah.nameArabic}
        </span>
      </div>

      <div className={styles.verseBlock} data-whole-highlight={highlight.kind === 'verse' || undefined}>
        {versesLoading && !verse ? (
          <div className={styles.skeleton} role="status" aria-label={copy.versesLoading}>
            <Skeleton width="90%" height={32} shape="text" />
            <Skeleton width="72%" height={32} shape="text" />
            <Skeleton width="84%" height={18} shape="text" />
          </div>
        ) : versesError && !verse ? (
          <div className={styles.errorRow}>
            <p>{copy.versesError}</p>
            <button type="button" className={styles.ghostBtn} onClick={onRetryVerses}>
              {copy.errorRetry}
            </button>
          </div>
        ) : verse ? (
          <>
            <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
              {verse.words.map((w) => {
                const isWordActive = highlight.kind === 'word' && highlight.position === w.position;
                return (
                  <Fragment key={w.position}>
                    <span className={styles.word} data-active={isWordActive || undefined}>
                      {w.text}
                    </span>{' '}
                  </Fragment>
                );
              })}
              <AyahMark number={verse.number} />
            </p>
            {verse.translation ? (
              <p translate="no" className={`${styles.translation} notranslate`}>
                {verse.translation}
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <div className={styles.storyStrip}>
        <p className={styles.storyMeta}>{storyMeta}</p>
        {storyExcerpt ? <p className={styles.storyExcerpt}>{storyExcerpt}</p> : null}
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.primaryBtn} onClick={onKeepReciting}>
          <Icon name="mic" size={16} />
          <span>{copy.actionKeepReciting}</span>
        </button>

        <Link href={`/quran/${surah.number}#story`} className={styles.ghostBtn}>
          <span>{copy.actionReadStory}</span>
        </Link>

        <Link href={`/quran/${surah.number}#ayah-${ayahNumber}`} className={styles.ghostBtn}>
          <span>{copy.actionOpenReader}</span>
        </Link>

        <button
          type="button"
          className={styles.ghostBtn}
          aria-pressed={bookmarked}
          data-active={bookmarked || undefined}
          onClick={onBookmark}
        >
          <Icon name="bookmark" size={16} filled={bookmarked} />
          <span>{bookmarked ? copy.actionBookmarked : copy.actionBookmark}</span>
        </button>

        <button type="button" className={styles.textBtn} onClick={onReset}>
          {copy.actionTryAgain}
        </button>
      </div>
    </motion.section>
  );
}
