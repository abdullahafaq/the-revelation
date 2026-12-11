'use client';

import { Fragment, useEffect, useRef } from 'react';
import { AyahMark } from '@/components/reader/AyahMark';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Verse } from '@/lib/qf/types';
import { resolveHighlight, type WordKey, wordKey } from '@/lib/recite/state';
import type {
  ConfirmedSlip,
  PracticePassage,
  ReciteMode,
  ReciteSurahMeta,
  VisibilityMode,
  WordPosition,
} from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './ReciteFollowView.module.css';

interface ReciteFollowViewProps {
  mode: ReciteMode;
  surah: ReciteSurahMeta;
  passage: PracticePassage | null;
  verses: Verse[];
  versesLoading: boolean;
  versesError: boolean;
  visibility: VisibilityMode;
  activeWord: WordPosition | null;
  clearedWords: ReadonlySet<WordKey>;
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  stuckHint: WordPosition | null;
  skippedAyah: number | null;
  elapsedSeconds: number;
  copy: Record<string, string>;
  onCycleVisibility(): void;
  onStop(): void;
  onRetryVerses(): void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ReciteFollowView({
  mode,
  surah,
  passage,
  verses,
  versesLoading,
  versesError,
  visibility,
  activeWord,
  clearedWords,
  slipsByWord,
  stuckHint,
  skippedAyah,
  elapsedSeconds,
  copy,
  onCycleVisibility,
  onStop,
  onRetryVerses,
}: ReciteFollowViewProps) {
  const lastScrolledAyah = useRef<number | null>(null);

  const currentAyah = activeWord && activeWord.surah === surah.number ? activeWord.ayah : null;

  // Keep the current verse in view while reciting; never jump under reduced motion.
  useEffect(() => {
    if (currentAyah === null || currentAyah === lastScrolledAyah.current) return;
    lastScrolledAyah.current = currentAyah;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.getElementById(`recite-ayah-${currentAyah}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [currentAyah]);

  const title =
    mode === 'practise' && passage
      ? fill(copy.followTitle ?? '', {
          surah: surah.name,
          from: passage.fromAyah,
          to: passage.toAyah,
        })
      : fill(copy.followFreeTitle ?? '', { surah: surah.name });

  const visLabel =
    visibility === 'hide' ? copy.capsuleHide : visibility === 'first' ? copy.capsuleFirst : copy.capsuleShow;

  const elapsedFormatted = formatElapsed(elapsedSeconds);

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>{copy.privacyLine}</p>
          <h2 className={styles.title}>{title}</h2>
        </div>
        <span lang="ar" dir="rtl" className={styles.arabicName}>
          {surah.nameArabic}
        </span>
      </header>

      {skippedAyah !== null ? (
        <div className={styles.skippedPill} role="status">
          {fill(copy.skippedPill ?? '', { ayah: skippedAyah })}
        </div>
      ) : null}

      <div className={styles.verses}>
        {versesLoading && verses.length === 0 ? (
          <div className={styles.skeletonList} role="status" aria-label={copy.versesLoading}>
            <Skeleton width="92%" height={34} shape="text" />
            <Skeleton width="78%" height={34} shape="text" />
            <Skeleton width="86%" height={34} shape="text" />
          </div>
        ) : versesError && verses.length === 0 ? (
          <div className={styles.errorBox}>
            <p>{copy.versesError}</p>
            <button type="button" className={styles.retryBtn} onClick={onRetryVerses}>
              {copy.errorRetry}
            </button>
          </div>
        ) : (
          verses.map((verse) => {
            const isCurrentVerse = currentAyah === verse.number;
            const highlight = isCurrentVerse
              ? resolveHighlight(verse.words.length, activeWord?.word ?? null)
              : { kind: 'none' as const };
            const isVerseHidden =
              mode === 'practise' &&
              visibility !== 'show' &&
              verse.words.some((w) => {
                const k = wordKey({ surah: surah.number, ayah: verse.number, word: w.position });
                const isFirstVisible = visibility === 'first' && w.position === 1;
                return !isFirstVisible && !clearedWords.has(k) && !slipsByWord.has(k);
              });

            return (
              <article
                key={verse.key}
                id={`recite-ayah-${verse.number}`}
                className={styles.verseRow}
                data-active={isCurrentVerse || undefined}
                data-whole-highlight={highlight.kind === 'verse' || undefined}
              >
                <div className={styles.verseMeta}>
                  <span className={styles.verseKey}>{verse.key}</span>
                  {isVerseHidden ? (
                    <span className={styles.srOnly}>
                      {fill(copy.verseHiddenAria ?? '', { n: verse.number })}
                    </span>
                  ) : null}
                </div>

                <p lang="ar" dir="rtl" className={styles.arabic}>
                  {verse.words.map((w) => {
                    const k = wordKey({ surah: surah.number, ayah: verse.number, word: w.position });
                    const isWordActive = highlight.kind === 'word' && highlight.position === w.position;
                    const hasSlip = slipsByWord.has(k);
                    const isCleared = clearedWords.has(k);
                    const isHint =
                      stuckHint !== null &&
                      stuckHint.surah === surah.number &&
                      stuckHint.ayah === verse.number &&
                      stuckHint.word === w.position;

                    const isHidden =
                      mode === 'practise' &&
                      visibility !== 'show' &&
                      !(visibility === 'first' && w.position === 1) &&
                      !isCleared &&
                      !hasSlip &&
                      !isHint;

                    return (
                      <Fragment key={w.position}>
                        <span
                          className={styles.word}
                          aria-hidden={isHidden || undefined}
                          data-active={isWordActive || undefined}
                          data-hidden={isHidden || undefined}
                          data-hint={isHint && !isCleared && !hasSlip ? true : undefined}
                          data-slip={hasSlip || undefined}
                        >
                          {w.text}
                        </span>{' '}
                      </Fragment>
                    );
                  })}
                  <AyahMark number={verse.number} />
                </p>

                {mode === 'find' || visibility === 'show' ? (
                  <p className={styles.translation}>{verse.translation}</p>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      <div className={styles.capsuleWrap}>
        <div className={styles.capsule} role="toolbar" aria-label={title}>
          {mode === 'practise' ? (
            <button type="button" className={styles.capsuleBtn} onClick={onCycleVisibility}>
              <Icon name={visibility === 'show' ? 'eye' : 'eyeOff'} size={16} />
              <span>{visLabel}</span>
            </button>
          ) : null}

          <span
            role="timer"
            className={styles.elapsed}
            aria-label={fill(copy.capsuleElapsedAria ?? '', { time: elapsedFormatted })}
          >
            {elapsedFormatted}
          </span>

          <button type="button" className={styles.stopBtn} onClick={onStop}>
            <span>{copy.capsuleStop}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
