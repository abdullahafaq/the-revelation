'use client';

import type { EngineEvent } from '@tilawa/core';
import Link from 'next/link';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReaderCopy } from '@/lib/reader/types';
import { errorText } from '@/lib/recite/error-text';
import { warmListenerCode } from '@/lib/recite/listener';
import {
  type PracticeLog,
  readPracticeLog,
  recordPracticeRun,
  slipsBySurah,
} from '@/lib/recite/practice-log';
import { resumeAyah } from '@/lib/recite/range';
import { initialReciteState, type ReciteSessionState, reduceReciteEvent } from '@/lib/recite/state';
import { resolveStuckHint } from '@/lib/recite/stuck-hint';
import { buildPracticeSummary } from '@/lib/recite/summary';
import type {
  Hypothesis,
  PracticePassage,
  PracticeSummary,
  ReciteMode,
  RecitePageData,
  VisibilityMode,
} from '@/lib/recite/types';
import { useListener, useRecitationSession } from '@/lib/recite/use-recitation-session';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { fill } from '@/lib/text/template';
import { FoundCard } from './FoundCard';
import { DownloadNotice, ListenerOrb, useLoadLabel } from './ListenerOrb';
import { PausedActions } from './PausedActions';
import { PracticeSummaryCard } from './PracticeSummaryCard';
import { PractisePicker } from './PractisePicker';
import { ReciteBackdrop } from './ReciteBackdrop';
import styles from './ReciteClient.module.css';
import { ReciteFollowView } from './ReciteFollowView';
import { WaitReel } from './WaitReel';

const SLOW_LOCK_MS = 20_000;
type Stage = 'start' | 'listening' | 'found' | 'follow' | 'summary';
/** What is on screen: the stage, unless the listener is still loading or could not start. */
type View = Stage | 'loading' | 'error';

interface ReciteClientProps {
  data: RecitePageData;
  /** The reader's Aa copy, for the display options in the Practise view. */
  displayCopy: { surah: ReaderCopy['surah']; close: string };
  initialMode: ReciteMode;
  initialPassage: PracticePassage | null;
  /** The site search's surah spelling aliases, for the Practise picker. */
  surahAliases: Readonly<Record<string, number>>;
}

export function ReciteClient({
  data,
  displayCopy,
  initialMode,
  initialPassage,
  surahAliases,
}: ReciteClientProps) {
  const { surahs, defaultScene, practiseScene, mushafScene, copy } = data;
  const progress = useProgress();
  const toast = useToast();

  const surahByNumber = useMemo(() => new Map(surahs.map((s) => [s.number, s])), [surahs]);

  const [stage, setStage] = useState<Stage>('start');
  const [mode, setMode] = useState<ReciteMode>(initialMode);
  const [visibility, setVisibility] = useState<VisibilityMode>('hide');
  const [pickerOpen, setPickerOpen] = useState(initialMode === 'practise' && initialPassage !== null);
  const [passage, setPassage] = useState<PracticePassage | null>(initialPassage);
  const [selectedFound, setSelectedFound] = useState<{ surah: number; ayah: number } | null>(null);
  const [sessionState, setSessionState] = useState<ReciteSessionState>(() => initialReciteState());
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [slowListening, setSlowListening] = useState(false);
  const [lastPositionWallMs, setLastPositionWallMs] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [summary, setSummary] = useState<PracticeSummary | null>(null);
  const [practiceLog, setPracticeLog] = useState<PracticeLog>({});
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [announcement, setAnnouncement] = useState('');

  const stageRef = useRef<Stage>(stage);
  stageRef.current = stage;
  // Events can arrive faster than renders, and the last ones as the session ends: the ref is the truth.
  const sessionStateRef = useRef<ReciteSessionState>(sessionState);
  const resetSession = useCallback(() => {
    sessionStateRef.current = initialReciteState();
    setSessionState(sessionStateRef.current);
  }, []);

  const onEvent = (event: EngineEvent, take: number) => {
    const next = reduceReciteEvent(sessionStateRef.current, event, take);
    sessionStateRef.current = next;
    setSessionState(next);
    if (event.type === 'position') {
      setLastPositionWallMs(Date.now());
      if (event.state === 'locked' && next.activeWord && stageRef.current === 'listening') {
        showFound(next.activeWord.surah, next.activeWord.ayah);
      }
    } else if (event.type === 'checker' && event.state === 'confirmed' && mode === 'practise') {
      setAnnouncement(fill(copy.slipAnnounce ?? '', { ayah: event.location.ayah }));
    }
  };

  const {
    recitation,
    phase,
    error: errorKind,
    elapsedSeconds,
  } = useRecitationSession({ onEvent, onLevel: setVoiceLevel });
  const view: View = phase === 'loading' || phase === 'error' ? phase : stage;
  const paused = phase === 'paused';

  const showFound = (surah: number, ayah: number) => {
    stageRef.current = 'found';
    setSelectedFound({ surah, ayah });
    setStage('found');
    const meta = surahByNumber.get(surah);
    if (meta) setAnnouncement(fill(copy.foundAnnounce ?? '', { surah: meta.name, ayah }));
  };

  // Each stage is its own screen: start it from the top, not wherever the last one was scrolled to.
  const prevViewRef = useRef<View>(view);
  useLayoutEffect(() => {
    if (prevViewRef.current === view) return;
    prevViewRef.current = view;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [view]);

  useEffect(() => {
    setPracticeLog(readPracticeLog());
  }, []);

  useEffect(() => {
    let cancelled = false;
    progress
      .getBookmarks()
      .then((list) => {
        if (!cancelled) setBookmarks(new Set(list));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [progress]);

  // Back to the home screen with nothing left over from the last run (its painting included).
  const goHome = useCallback(() => {
    setSelectedFound(null);
    setSummary(null);
    resetSession();
    setMode('find');
    setStage('start');
  }, [resetSession]);

  // The stuck hint counts from the last word heard, so it needs a clock while reciting.
  useEffect(() => {
    if (phase !== 'listening' || stage !== 'follow') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [phase, stage]);

  // 20 s timer in Find listening before showing "Keep going, a few more words help".
  useEffect(() => {
    if (stage !== 'listening' || phase !== 'listening') {
      setSlowListening(false);
      return;
    }
    const id = window.setTimeout(() => setSlowListening(true), SLOW_LOCK_MS);
    return () => window.clearTimeout(id);
  }, [phase, stage]);

  const startFind = useCallback(() => {
    // First, while the tap is fresh: iOS asks for the microphone only now (D-125).
    const started = recitation.start((tilawa) => tilawa.startFreeRecitation());
    setSelectedFound(null);
    setSummary(null);
    setMode('find');
    resetSession();
    setStage('listening');
    void started;
  }, [recitation, resetSession]);

  const startPractise = useCallback(
    (target: PracticePassage, vis: VisibilityMode) => {
      const started = recitation.start((tilawa) =>
        tilawa.startMemorization(
          {
            surah: target.surah,
            // A session that had to be reopened picks up at the first ayah not yet finished.
            fromAyah: resumeAyah(target, sessionStateRef.current.recitedAyahs),
            toAyah: target.toAyah,
          },
          { confirm: { after: 'next-word' } },
        ),
      );
      setPickerOpen(false);
      setSummary(null);
      setMode('practise');
      setPassage(target);
      setVisibility(vis);
      resetSession();
      setLastPositionWallMs(Date.now());
      setStage('follow');
      void started;
    },
    [recitation, resetSession],
  );

  const pause = useCallback(() => recitation.pause(), [recitation]);
  const resume = useCallback(() => {
    void recitation.resume();
    setLastPositionWallMs(Date.now());
  }, [recitation]);

  const handleStop = useCallback(async () => {
    const cancelled = recitation.getSnapshot().phase === 'loading';
    const seconds = recitation.elapsedMs() / 1000;
    await recitation.stop();
    if (!cancelled && mode === 'practise' && passage && stageRef.current === 'follow') {
      const current = sessionStateRef.current;
      const result = buildPracticeSummary({
        passage,
        recitedAyahs: current.recitedAyahs,
        unresolvedSlipAyahs: current.unresolvedSlipAyahs,
        slips: current.slipsByWord.values(),
        elapsedSeconds: seconds,
      });
      setSummary(result);
      const slipKeys = [
        ...new Set([...current.slipsByWord.values()].map((s) => `${s.location.surah}:${s.location.ayah}`)),
      ];
      setPracticeLog(recordPracticeRun(passage.surah, result.cleanRun, undefined, undefined, slipKeys));
      setStage('summary');
      const surahMeta = surahByNumber.get(passage.surah);
      if (surahMeta) {
        const line = fill(copy.summaryCleanAll ?? '', {
          surah: surahMeta.name,
          from: result.fromAyah,
          to: result.toAyah,
          clean: result.cleanCount,
        });
        setAnnouncement(fill(copy.summaryAnnounce ?? '', { line }));
      }
    } else {
      goHome();
    }
  }, [copy.summaryAnnounce, copy.summaryCleanAll, goHome, mode, passage, recitation, surahByNumber]);

  // Keyboard: Space starts, then pauses and continues; Escape stops.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pickerOpen) return;
      const live = phase === 'listening' || phase === 'paused' || phase === 'loading';
      if (e.key === 'Escape' && live) {
        e.preventDefault();
        void handleStop();
        return;
      }
      const tag = e.target instanceof HTMLElement ? e.target.tagName : '';
      if (e.key !== ' ' || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
      if (phase === 'listening') pause();
      else if (phase === 'paused') resume();
      else if (view === 'start') startFind();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStop, pause, phase, pickerOpen, resume, startFind, view]);

  const activeSurahNumber =
    mode === 'practise' && passage
      ? passage.surah
      : (selectedFound?.surah ?? sessionState.activeWord?.surah ?? null);

  const activeSurahMeta = activeSurahNumber ? (surahByNumber.get(activeSurahNumber) ?? null) : null;

  const verseRange = useMemo(() => {
    if (mode === 'practise' && passage) {
      return { surah: passage.surah, from: passage.fromAyah, to: passage.toAyah };
    }
    if (stage === 'found' && selectedFound) {
      return { surah: selectedFound.surah, from: selectedFound.ayah, to: selectedFound.ayah };
    }
    if (stage === 'follow' && activeSurahMeta) {
      const start = selectedFound?.ayah ?? 1;
      const end = Math.min(activeSurahMeta.versesCount, start + 49);
      return { surah: activeSurahMeta.number, from: start, to: end };
    }
    return { surah: null, from: 1, to: 1 };
  }, [activeSurahMeta, mode, passage, selectedFound, stage]);

  const {
    verses,
    status: versesStatus,
    retry: retryVerses,
  } = useSurahVerses(verseRange.surah, verseRange.from, verseRange.to);

  const foundVerse = useMemo(() => {
    if (!selectedFound) return null;
    return verses.find((v) => v.number === selectedFound.ayah) ?? null;
  }, [selectedFound, verses]);

  const handleBookmarkFound = async () => {
    if (!selectedFound) return;
    const key = `${selectedFound.surah}:${selectedFound.ayah}`;
    const nextValue = !bookmarks.has(key);
    try {
      const saved = await progress.setBookmark(key, nextValue);
      setBookmarks((prev) => {
        const next = new Set(prev);
        if (saved) next.add(key);
        else next.delete(key);
        return next;
      });
      toast({ message: saved ? `${copy.actionBookmarked} · ${key}` : `${copy.actionBookmark} · ${key}` });
    } catch {
      // Quietly ignore storage error.
    }
  };

  const stuckHint = resolveStuckHint({
    mode,
    visibility,
    listening: stage === 'follow' && phase === 'listening',
    lastPositionAt: lastPositionWallMs,
    now: nowTick,
    expected: sessionState.expectedWord,
  });

  const sceneImage = activeSurahMeta ? activeSurahMeta.image : defaultScene;
  const backdropVariant =
    view === 'found' || view === 'summary' ? 'left' : view === 'start' ? 'start' : 'center';
  const loadLabel = useLoadLabel(copy);
  const downloading = useListener().view.kind === 'download';

  const errorCopy = errorText(errorKind ?? 'download-failed', copy);

  return (
    <div className={styles.page}>
      {view !== 'follow' ? <ReciteBackdrop image={sceneImage} variant={backdropVariant} /> : null}

      {view === 'follow' && activeSurahMeta ? (
        <ReciteFollowView
          mode={mode}
          surah={activeSurahMeta}
          passage={passage}
          verses={verses}
          versesLoading={versesStatus === 'loading'}
          versesError={versesStatus === 'error'}
          visibility={visibility}
          activeWord={sessionState.activeWord}
          clearedWords={sessionState.clearedWords}
          recitedRuns={sessionState.recitedRuns}
          recitedAyahs={sessionState.recitedAyahs}
          slipsByWord={sessionState.slipsByWord}
          stuckHint={stuckHint}
          skippedAyah={sessionState.skippedAyah}
          elapsedSeconds={elapsedSeconds}
          paused={paused}
          pausedError={paused ? errorKind : null}
          onPause={pause}
          onContinue={resume}
          copy={copy}
          displayCopy={displayCopy}
          onVisibilityChange={setVisibility}
          onStop={() => void handleStop()}
          onRetryVerses={retryVerses}
        />
      ) : (
        <div className={styles.stage} data-align={backdropVariant === 'left' ? 'left' : 'center'}>
          {view === 'start' ? (
            <section className={styles.start} aria-label={copy.title}>
              <p className={styles.eyebrow}>{copy.eyebrow}</p>
              <h1 className={styles.heading}>{copy.title}</h1>

              <div className={styles.orbWrap}>
                <ListenerOrb
                  copy={copy}
                  state="idle"
                  label={copy.findMicAria ?? ''}
                  onClick={startFind}
                  onWarm={warmListenerCode}
                />
              </div>

              <p className={styles.privacyLine}>{copy.privacyLine}</p>
              <DownloadNotice copy={copy} className={styles.notice ?? ''} />

              <div className={styles.cards}>
                <button
                  type="button"
                  className={styles.optionCard}
                  onClick={() => setPickerOpen(true)}
                  style={
                    practiseScene.base ? ({ '--card-base': practiseScene.base } as CSSProperties) : undefined
                  }
                >
                  <picture className={styles.cardPicture}>
                    {practiseScene.portrait ? (
                      <source media="(max-width: 743px)" srcSet={practiseScene.portrait} />
                    ) : null}
                    <img
                      src={practiseScene.src}
                      alt=""
                      width={practiseScene.width}
                      height={practiseScene.height}
                      className={styles.cardImage}
                      style={practiseScene.focal ? { objectPosition: practiseScene.focal } : undefined}
                    />
                  </picture>
                  <span className={styles.cardContent}>
                    <span className={styles.cardTitle}>{copy.practiseTitle}</span>
                    <span className={styles.cardDesc}>{copy.practiseSub}</span>
                    <span className={styles.cardFoot}>
                      <span className={styles.cardMeta}>{copy.practiseMeta}</span>
                      <Icon name="arrow" size={16} className={styles.cardArrow} />
                    </span>
                  </span>
                </button>

                <Link
                  href="/recite/mushaf"
                  className={styles.optionCard}
                  style={
                    mushafScene.base ? ({ '--card-base': mushafScene.base } as CSSProperties) : undefined
                  }
                >
                  <picture className={styles.cardPicture}>
                    {mushafScene.portrait ? (
                      <source media="(max-width: 743px)" srcSet={mushafScene.portrait} />
                    ) : null}
                    <img
                      src={mushafScene.src}
                      alt=""
                      width={mushafScene.width}
                      height={mushafScene.height}
                      className={styles.cardImage}
                      style={mushafScene.focal ? { objectPosition: mushafScene.focal } : undefined}
                    />
                  </picture>
                  <span className={styles.cardContent}>
                    <span className={styles.cardTitle}>{copy.mushafCardTitle}</span>
                    <span className={styles.cardDesc}>{copy.mushafCardSub}</span>
                    <span className={styles.cardFoot}>
                      <span className={styles.cardMeta}>{copy.mushafCardMeta}</span>
                      <Icon name="arrow" size={16} className={styles.cardArrow} />
                    </span>
                  </span>
                </Link>
              </div>
              {(() => {
                const slipGroups = slipsBySurah(practiceLog);
                if (slipGroups.length === 0) return null;
                return (
                  <div className={styles.slipsCard}>
                    <p className={styles.slipsKicker}>{copy.reviseSlipsKicker}</p>
                    <h2 className={styles.slipsTitle}>{copy.reviseSlipsTitle}</h2>
                    <ul className={styles.slipsList}>
                      {slipGroups.map((group) => {
                        const s = surahByNumber.get(group.surah);
                        return (
                          <li key={group.surah} className={styles.slipsRow}>
                            <div className={styles.slipsMeta}>
                              <span className={styles.slipsSurah}>{s?.name ?? `Surah ${group.surah}`}</span>
                              <span className={styles.slipsKeys}>{group.keys.join(' · ')}</span>
                            </div>
                            <button
                              type="button"
                              className={styles.slipsBtn}
                              onClick={() =>
                                startPractise(
                                  {
                                    surah: group.surah,
                                    fromAyah: group.minAyah,
                                    toAyah: group.maxAyah,
                                  },
                                  visibility,
                                )
                              }
                            >
                              {copy.reviseSlipsPractise}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })()}
            </section>
          ) : null}

          {view === 'loading' ? (
            <section className={styles.orbScreen} aria-busy="true">
              <ListenerOrb
                copy={copy}
                state="loading"
                label={copy.loadingProgressAria ?? ''}
                onClick={pause}
              />
              <p className={styles.orbLead} role="status">
                {loadLabel}
              </p>
              <button type="button" className={styles.textCancelBtn} onClick={() => void handleStop()}>
                {copy.loadingCancel}
              </button>
              {downloading && data.waitItems.length > 0 ? (
                <WaitReel items={data.waitItems} copy={data.waitCopy} />
              ) : null}
            </section>
          ) : null}

          {view === 'listening' ? (
            <section className={styles.orbScreen} aria-label={copy.listeningPrompt}>
              <ListenerOrb
                copy={copy}
                state={paused ? 'paused' : 'listening'}
                level={voiceLevel}
                label={(paused ? copy.continueAria : copy.stopMicAria) ?? ''}
                onClick={paused ? resume : () => void handleStop()}
              />

              <p className={styles.orbLead} role="status">
                {paused
                  ? copy.pausedTitle
                  : sessionState.trackerState === 'lost' || slowListening
                    ? copy.listeningSlow
                    : copy.listeningPrompt}
              </p>
              {paused ? (
                <PausedActions
                  copy={copy}
                  error={errorKind}
                  onContinue={resume}
                  onStop={() => void handleStop()}
                />
              ) : null}

              {sessionState.trackerState === 'ambiguous' && sessionState.hypotheses.length > 0 ? (
                <div className={styles.ambiguous}>
                  <p className={styles.ambiguousHeading}>
                    {fill(copy.ambiguousHeading ?? '', { n: sessionState.hypotheses.length })}
                  </p>
                  <div className={styles.chips}>
                    {sessionState.hypotheses.map((h) => {
                      const s = surahByNumber.get(h.surah);
                      return (
                        <button
                          key={`${h.surah}:${h.ayah}`}
                          type="button"
                          className={styles.chipBtn}
                          onClick={() => showFound(h.surah, h.ayah)}
                        >
                          {fill(copy.ambiguousChip ?? '', {
                            surah: s?.name ?? String(h.surah),
                            ayah: h.ayah,
                          })}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {view === 'found' && activeSurahMeta && selectedFound ? (
            <FoundCard
              surah={activeSurahMeta}
              ayahNumber={selectedFound.ayah}
              verse={foundVerse}
              versesLoading={versesStatus === 'loading'}
              versesError={versesStatus === 'error'}
              activeWord={
                sessionState.activeWord &&
                sessionState.activeWord.surah === selectedFound.surah &&
                sessionState.activeWord.ayah === selectedFound.ayah
                  ? sessionState.activeWord.word
                  : null
              }
              bookmarked={bookmarks.has(`${selectedFound.surah}:${selectedFound.ayah}`)}
              copy={copy}
              onKeepReciting={() => {
                if (paused) resume();
                setStage('follow');
              }}
              onBookmark={() => void handleBookmarkFound()}
              onRetryVerses={retryVerses}
              onReset={startFind}
              onBack={() => {
                recitation.abandon();
                goHome();
              }}
            />
          ) : null}

          {view === 'summary' && summary && activeSurahMeta ? (
            <PracticeSummaryCard
              surah={activeSurahMeta}
              summary={summary}
              verses={verses}
              copy={copy}
              onPractiseSlips={(slipRange) => startPractise(slipRange, 'hide')}
              onDone={goHome}
            />
          ) : null}

          {view === 'error' ? (
            <section className={styles.errorWrap} role="alert">
              <h2 className={styles.errorTitle}>{errorCopy.title}</h2>
              <p className={styles.errorBody}>{errorCopy.body}</p>
              <div className={styles.errorActions}>
                {errorCopy.retryable ? (
                  <button
                    type="button"
                    className={styles.retryPrimaryBtn}
                    onClick={() => {
                      if (mode === 'practise' && passage) {
                        startPractise(passage, visibility);
                      } else {
                        startFind();
                      }
                    }}
                  >
                    {copy.errorRetry}
                  </button>
                ) : null}
                <button
                  type="button"
                  className={styles.textCancelBtn}
                  onClick={() => {
                    recitation.abandon();
                    goHome();
                  }}
                >
                  {copy.errorDismiss}
                </button>
              </div>
            </section>
          ) : null}
        </div>
      )}

      <PractisePicker
        open={pickerOpen}
        surahs={surahs}
        surahAliases={surahAliases}
        practiceLog={practiceLog}
        initialPassage={passage}
        visibility={visibility}
        copy={copy}
        onVisibilityChange={setVisibility}
        onStart={(p, vis) => startPractise(p, vis)}
        onClose={() => setPickerOpen(false)}
      />

      <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
