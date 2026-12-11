'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ArabicWordState } from '@/components/reader/ArabicLine';
import readerStyles from '@/components/reader/Reader.module.css';
import { VerseRow } from '@/components/reader/VerseRow';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Verse } from '@/lib/qf/types';
import { resolveHighlight, type WordKey, wordKey } from '@/lib/recite/state';
import {
  computeAutoScrollTarget,
  computePillGeometry,
  type PillGeometry,
  stepSmoothScroll,
} from '@/lib/recite/tracking';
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
  recitedAyahs: ReadonlySet<number>;
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  stuckHint: WordPosition | null;
  skippedAyah: number | null;
  elapsedSeconds: number;
  copy: Record<string, string>;
  onCycleVisibility(): void;
  onStop(): void;
  onRetryVerses(): void;
}

const MANUAL_SCROLL_PAUSE_MS = 4000;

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
  recitedAyahs,
  slipsByWord,
  stuckHint,
  skippedAyah,
  elapsedSeconds,
  copy,
  onCycleVisibility,
  onStop,
  onRetryVerses,
}: ReciteFollowViewProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<(PillGeometry & { visible: boolean }) | null>(null);
  const userScrollUntilRef = useRef<number>(0);
  const scrollTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);

  const currentAyah = activeWord && activeWord.surah === surah.number ? activeWord.ayah : null;
  const currentWordPos = activeWord && activeWord.surah === surah.number ? activeWord.word : null;

  // Pause auto-scroll for 4 seconds whenever the reader scrolls by hand.
  useEffect(() => {
    const pauseAutoScroll = () => {
      userScrollUntilRef.current = Date.now() + MANUAL_SCROLL_PAUSE_MS;
      scrollTargetRef.current = null;
    };
    window.addEventListener('wheel', pauseAutoScroll, { passive: true });
    window.addEventListener('touchstart', pauseAutoScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', pauseAutoScroll);
      window.removeEventListener('touchstart', pauseAutoScroll);
    };
  }, []);

  // Measure the active word rect and smoothly glide the single gold pill + rAF auto-scroll.
  const measureActiveWord = useCallback(() => {
    const listEl = listRef.current;
    if (!listEl || currentAyah === null || currentWordPos === null) {
      setPill((prev) => (prev?.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const wordEl = listEl.querySelector<HTMLElement>(
      `[data-ayah="${currentAyah}"] [data-word="${currentWordPos}"]`,
    );
    if (!wordEl) {
      setPill((prev) => (prev?.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const containerRect = listEl.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();
    const geom = computePillGeometry(wordRect, containerRect, 6, 2);
    setPill({ ...geom, visible: true });

    // Auto-scroll so the active line sits at ~40% of the viewport height.
    if (Date.now() < userScrollUntilRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const elementTopInDoc = wordRect.top + window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const target = computeAutoScrollTarget(
      elementTopInDoc,
      wordRect.height,
      window.innerHeight,
      0.4,
      maxScroll,
    );

    if (reduced) {
      window.scrollTo({ top: target, behavior: 'auto' });
      return;
    }

    scrollTargetRef.current = target;
    if (!rafRef.current) {
      const tick = () => {
        const goal = scrollTargetRef.current;
        if (goal === null || Date.now() < userScrollUntilRef.current) {
          rafRef.current = 0;
          return;
        }
        const { nextY, done } = stepSmoothScroll(window.scrollY, goal);
        window.scrollTo({ top: nextY, behavior: 'auto' });
        if (done) {
          scrollTargetRef.current = null;
          rafRef.current = 0;
          return;
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    }
  }, [currentAyah, currentWordPos]);

  useLayoutEffect(() => {
    if (verses.length === 0) return;
    measureActiveWord();
  }, [measureActiveWord, verses.length]);

  useEffect(() => {
    const onResize = () => measureActiveWord();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [measureActiveWord]);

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
  const totalInRange = passage ? passage.toAyah - passage.fromAyah + 1 : surah.versesCount;
  const progressAyah = currentAyah ?? passage?.fromAyah ?? verses[0]?.number ?? 1;
  const progressLabel = fill(copy.capsuleProgress ?? 'Verse {n} of {total}', {
    n: progressAyah,
    total: totalInRange,
  });

  return (
    <div className={`${readerStyles.reader} ${styles.shell}`} data-player="true">
      <div className={readerStyles.page}>
        <div className={`${readerStyles.list} ${styles.container}`}>
          <header className={styles.head}>
            <div>
              <p className={styles.kicker}>{copy.privacyLine}</p>
              <h1 className={styles.title}>{title}</h1>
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

          <div ref={listRef} className={styles.verseList}>
            {pill ? (
              <div
                className={styles.glidePill}
                aria-hidden="true"
                data-visible={pill.visible || undefined}
                style={{
                  transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
                  width: `${pill.width}px`,
                  height: `${pill.height}px`,
                }}
              />
            ) : null}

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
                  ? resolveHighlight(verse.words.length, currentWordPos)
                  : { kind: 'none' as const };

                const allWordsRecited =
                  verse.words.length > 0 &&
                  verse.words.every((w) =>
                    clearedWords.has(wordKey({ surah: surah.number, ayah: verse.number, word: w.position })),
                  );
                const verseDone = allWordsRecited || recitedAyahs.has(verse.number);
                const showTranslation = mode === 'find' || visibility === 'show' || verseDone;

                const hasHiddenWords =
                  mode === 'practise' &&
                  visibility !== 'show' &&
                  verse.words.some((w) => {
                    const k = wordKey({ surah: surah.number, ayah: verse.number, word: w.position });
                    const isFirstVisible = visibility === 'first' && w.position === 1;
                    return !isFirstVisible && !clearedWords.has(k) && !slipsByWord.has(k);
                  });

                const getWordState = (pos: number): ArabicWordState => {
                  const k = wordKey({ surah: surah.number, ayah: verse.number, word: pos });
                  const hasSlip = slipsByWord.has(k);
                  const isCleared = clearedWords.has(k);
                  const isWordActive = highlight.kind === 'word' && highlight.position === pos;
                  const isHint =
                    stuckHint !== null &&
                    stuckHint.surah === surah.number &&
                    stuckHint.ayah === verse.number &&
                    stuckHint.word === pos;

                  const isHidden =
                    mode === 'practise' &&
                    visibility !== 'show' &&
                    !(visibility === 'first' && pos === 1) &&
                    !isCleared &&
                    !hasSlip &&
                    !isHint &&
                    !isWordActive;

                  const isRecitedInCurrent = isCurrentVerse && isCleared && !isWordActive;

                  return {
                    hidden: isHidden,
                    revealed: !isHidden && mode === 'practise',
                    recited: isRecitedInCurrent,
                    slip: hasSlip,
                    hint: isHint && !isCleared && !hasSlip,
                  };
                };

                return (
                  <VerseRow
                    key={verse.key}
                    verse={verse}
                    surahName={surah.name}
                    audio={isCurrentVerse ? 'playing' : null}
                    activeWord={highlight.kind === 'word' ? highlight.position : null}
                    wordByWord={true}
                    hideTools={true}
                    showTranslation={showTranslation}
                    hiddenVerseAria={
                      hasHiddenWords ? fill(copy.verseHiddenAria ?? '', { n: verse.number }) : undefined
                    }
                    wordState={getWordState}
                    suppressActiveGlow={true}
                  />
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className={styles.capsuleWrap}>
        <div className={styles.capsule} role="toolbar" aria-label={title}>
          {mode === 'practise' ? (
            <button type="button" className={styles.capsuleBtn} onClick={onCycleVisibility}>
              <Icon name={visibility === 'show' ? 'eye' : 'eyeOff'} size={16} />
              <span>{visLabel}</span>
            </button>
          ) : null}

          <span className={styles.progressText}>{progressLabel}</span>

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
