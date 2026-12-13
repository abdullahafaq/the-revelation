'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AaPanel } from '@/components/reader/AaPanel';
import type { ArabicWordState } from '@/components/reader/ArabicLine';
import readerStyles from '@/components/reader/Reader.module.css';
import { VerseRow } from '@/components/reader/VerseRow';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { DEFAULT_PREFS } from '@/lib/progress/local-store';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { Verse } from '@/lib/qf/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { errorText } from '@/lib/recite/error-text';
import { isRecitedWord, type RecitedRun, resolveHighlight, type WordKey, wordKey } from '@/lib/recite/state';
import { computeAutoScrollTarget, computePillGeometry, type PillGeometry } from '@/lib/recite/tracking';
import type {
  ConfirmedSlip,
  PracticePassage,
  ReciteErrorKind,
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
  recitedRuns: readonly RecitedRun[];
  recitedAyahs: ReadonlySet<number>;
  slipsByWord: ReadonlyMap<WordKey, ConfirmedSlip>;
  stuckHint: WordPosition | null;
  skippedAyah: number | null;
  elapsedSeconds: number;
  paused: boolean;
  /** Why the microphone didn't come back, if Continue was tried. */
  pausedError: ReciteErrorKind | null;
  copy: Record<string, string>;
  /** The reader's display copy, so the Aa panel here is the Quran page's own. */
  displayCopy: { surah: ReaderCopy['surah']; close: string };
  onVisibilityChange(mode: VisibilityMode): void;
  onPause(): void;
  onContinue(): void;
  onStop(): void;
  onRetryVerses(): void;
}

const MANUAL_SCROLL_PAUSE_MS = 4000;
/** Where the active line rests, as a share of the viewport height from the top. */
const FOLLOW_ANCHOR = 0.38;
/** Below this many pixels off target the view stays still, so words on one line don't nudge it. */
const FOLLOW_SLACK_PX = 24;
const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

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
  recitedRuns,
  recitedAyahs,
  slipsByWord,
  stuckHint,
  skippedAyah,
  elapsedSeconds,
  paused,
  pausedError,
  copy,
  displayCopy,
  onVisibilityChange,
  onPause,
  onContinue,
  onStop,
  onRetryVerses,
}: ReciteFollowViewProps) {
  const progress = useProgress();
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<(PillGeometry & { visible: boolean }) | null>(null);
  const userScrollUntilRef = useRef<number>(0);
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [aaOpen, setAaOpen] = useState(false);
  // The hiding mode the toggle returns to: the picker's choice, or plain "hide" if it began shown.
  const hidingModeRef = useRef<VisibilityMode>(visibility === 'show' ? 'hide' : visibility);
  useEffect(() => {
    if (visibility !== 'show') hidingModeRef.current = visibility;
  }, [visibility]);

  const currentAyah = activeWord && activeWord.surah === surah.number ? activeWord.ayah : null;
  const currentWordPos = activeWord && activeWord.surah === surah.number ? activeWord.word : null;

  // The Quran page's display prefs (theme, sizes, word by word) are shared with this view.
  useEffect(() => {
    let live = true;
    void progress.getPrefs().then((saved) => {
      if (!live) return;
      setPrefs(saved);
      setPrefsLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [progress]);

  const updatePrefs = useCallback(
    (patch: Partial<ReaderPrefs>) => {
      setPrefs((was) => ({ ...was, ...patch }));
      void progress.setPrefs(patch).then(setPrefs);
    },
    [progress],
  );

  // Like the reader, the theme and sizes live on <html> while this view is up, and leave with it.
  useEffect(() => {
    if (!prefsLoaded) return;
    const root = document.documentElement;
    if (prefs.theme === 'night') root.setAttribute('data-reader-theme', 'night');
    else root.removeAttribute('data-reader-theme');
    root.style.setProperty('--reader-ar-size', `${prefs.arabicSize}px`);
    root.style.setProperty('--reader-tr-size', `${prefs.translationSize}px`);
  }, [prefsLoaded, prefs.theme, prefs.arabicSize, prefs.translationSize]);
  useEffect(
    () => () => {
      const root = document.documentElement;
      root.removeAttribute('data-reader-theme');
      root.style.removeProperty('--reader-ar-size');
      root.style.removeProperty('--reader-tr-size');
    },
    [],
  );

  // A hand scroll (wheel, touch or scroll keys) pauses following for 4 seconds.
  useEffect(() => {
    const pauseAutoScroll = () => {
      userScrollUntilRef.current = Date.now() + MANUAL_SCROLL_PAUSE_MS;
    };
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) pauseAutoScroll();
    };
    window.addEventListener('wheel', pauseAutoScroll, { passive: true });
    window.addEventListener('touchmove', pauseAutoScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', pauseAutoScroll);
      window.removeEventListener('touchmove', pauseAutoScroll);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Escape with the Aa panel open closes only the panel: caught first, so the session's own Escape
  // (stop reciting) never sees it.
  useEffect(() => {
    if (!aaOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      setAaOpen(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [aaOpen]);

  // A new ayah always brings the view back to the reciter, even mid-pause. A layout effect declared
  // before the follow below, so the pause is lifted by the time that one measures.
  useLayoutEffect(() => {
    if (currentAyah !== null) userScrollUntilRef.current = 0;
  }, [currentAyah]);

  // Measures the active word for the gliding pill and, when asked to follow and not paused,
  // scrolls its line to the anchor.
  const measureActiveWord = useCallback(
    (follow: boolean) => {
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
      // Measured after every render, so an unchanged pill must keep its identity or this would loop.
      setPill((prev) =>
        prev?.visible &&
        prev.x === geom.x &&
        prev.y === geom.y &&
        prev.width === geom.width &&
        prev.height === geom.height
          ? prev
          : { ...geom, visible: true },
      );

      if (!follow || Date.now() < userScrollUntilRef.current) return;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const target = computeAutoScrollTarget(
        wordRect.top + window.scrollY,
        wordRect.height,
        window.innerHeight,
        FOLLOW_ANCHOR,
        maxScroll,
      );
      if (Math.abs(target - window.scrollY) < FOLLOW_SLACK_PX) return;
      // The browser's own smooth scroll retargets cleanly when the next word arrives mid-glide.
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: target, behavior: reduced ? 'instant' : 'smooth' });
    },
    [currentAyah, currentWordPos],
  );

  // The view follows only when the reciter moves on, so a hand scroll is never pulled back by
  // an unrelated render (the timer ticks every second).
  useLayoutEffect(() => {
    if (verses.length === 0) return;
    measureActiveWord(true);
  }, [measureActiveWord, verses.length]);

  // Any render can still move the words (a recited verse's translation appears, the hiding
  // changes), so the pill alone is re-measured after each one.
  useLayoutEffect(() => {
    if (verses.length === 0) return;
    measureActiveWord(false);
  });

  // Aa size changes and wrapping on resize move the words without a render here.
  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl) return;
    const observer = new ResizeObserver(() => measureActiveWord(false));
    observer.observe(listEl);
    return () => observer.disconnect();
  }, [measureActiveWord]);

  const title =
    mode === 'practise' && passage
      ? fill(copy.followTitle ?? '', {
          surah: surah.name,
          from: passage.fromAyah,
          to: passage.toAyah,
        })
      : fill(copy.followFreeTitle ?? '', { surah: surah.name });

  const hiding = visibility !== 'show';
  const toggleHiding = () => onVisibilityChange(hiding ? 'show' : hidingModeRef.current);
  const previewWord =
    verses[0]?.words
      .slice(0, 2)
      .map((w) => w.text)
      .join(' ') ?? '';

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

                const recited = (pos: number) =>
                  isRecitedWord(
                    { clearedWords, recitedRuns },
                    { surah: surah.number, ayah: verse.number, word: pos },
                  );
                const allWordsRecited =
                  verse.words.length > 0 && verse.words.every((w) => recited(w.position));
                const verseDone = allWordsRecited || recitedAyahs.has(verse.number);
                const showTranslation = mode === 'find' || visibility === 'show' || verseDone;

                const hasHiddenWords =
                  mode === 'practise' &&
                  visibility !== 'show' &&
                  verse.words.some((w) => {
                    const k = wordKey({ surah: surah.number, ayah: verse.number, word: w.position });
                    const isFirstVisible = visibility === 'first' && w.position === 1;
                    return !isFirstVisible && !recited(w.position) && !slipsByWord.has(k);
                  });

                const getWordState = (pos: number): ArabicWordState => {
                  const k = wordKey({ surah: surah.number, ayah: verse.number, word: pos });
                  const hasSlip = slipsByWord.has(k);
                  const isCleared = recited(pos);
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
                    wordByWord={prefs.wordByWord}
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
        {paused ? (
          <p className={styles.pausedNote} role={pausedError ? 'alert' : 'status'}>
            <strong>{copy.pausedTitle}</strong>{' '}
            {pausedError ? errorText(pausedError, copy).body : copy.pausedBody}
          </p>
        ) : null}
        <div className={styles.capsule} role="toolbar" aria-label={title}>
          <button
            type="button"
            className={styles.capsuleBtn}
            data-on={aaOpen || undefined}
            onClick={() => setAaOpen((open) => !open)}
            aria-label={displayCopy.surah.readingSettingsAria}
            aria-expanded={aaOpen}
          >
            <Icon name="aa" size={18} />
          </button>

          {mode === 'practise' ? (
            <button
              type="button"
              className={styles.capsuleBtn}
              data-on={hiding || undefined}
              aria-pressed={hiding}
              aria-label={copy.capsuleHide}
              onClick={toggleHiding}
            >
              <Icon name={hiding ? 'eyeOff' : 'eye'} size={16} />
              <span className={styles.hideLabel}>{copy.capsuleHide}</span>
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

          {/* One button that changes its job, so keyboard focus stays on it through pause and continue. */}
          <button
            type="button"
            className={styles.pauseBtn}
            data-paused={paused || undefined}
            aria-label={paused ? copy.continueAria : copy.capsulePause}
            onClick={paused ? onContinue : onPause}
          >
            <Icon name={paused ? 'play' : 'pause'} size={16} />
            <span className={styles.pauseLabel}>{paused ? copy.pausedContinue : copy.capsulePause}</span>
          </button>

          <button type="button" className={styles.stopBtn} onClick={onStop}>
            <span>{copy.capsuleStop}</span>
          </button>
        </div>
      </div>

      {aaOpen ? (
        <AaPanel
          t={displayCopy.surah}
          prefs={prefs}
          previewWord={previewWord}
          hideMode
          className={styles.aaPanel}
          closeLabel={displayCopy.close}
          onChange={updatePrefs}
          onClose={() => setAaOpen(false)}
        />
      ) : null}
    </div>
  );
}
