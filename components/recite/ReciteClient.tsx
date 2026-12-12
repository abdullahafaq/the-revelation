'use client';

import type { LoadProgress, Microphone, Tilawa, TilawaSession } from '@tilawa/core';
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
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import {
  type PracticeLog,
  readPracticeLog,
  recordPracticeRun,
  slipsBySurah,
} from '@/lib/recite/practice-log';
import { initialReciteState, type ReciteSessionState, reduceReciteEvent } from '@/lib/recite/state';
import { resolveStuckHint } from '@/lib/recite/stuck-hint';
import { buildPracticeSummary } from '@/lib/recite/summary';
import {
  classifyReciteError,
  estimateModelTier,
  initTilawa,
  isBrowserSupported,
  prepareMicrophone,
} from '@/lib/recite/tilawa-client';
import type {
  Hypothesis,
  PracticePassage,
  PracticeSummary,
  ReciteErrorKind,
  ReciteMode,
  RecitePageData,
  VisibilityMode,
} from '@/lib/recite/types';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { fill } from '@/lib/text/template';
import { FoundCard } from './FoundCard';
import { PracticeSummaryCard } from './PracticeSummaryCard';
import { PractisePicker } from './PractisePicker';
import { ReciteBackdrop } from './ReciteBackdrop';
import styles from './ReciteClient.module.css';
import { ReciteFollowView } from './ReciteFollowView';
import { WaitReel } from './WaitReel';

const SLOW_LOCK_MS = 20_000;
const RING_RADIUS = 68;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type ViewStage = 'start' | 'loading' | 'listening' | 'found' | 'follow' | 'summary' | 'error';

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

  const [stage, setStage] = useState<ViewStage>('start');
  const [mode, setMode] = useState<ReciteMode>(initialMode);
  const [visibility, setVisibility] = useState<VisibilityMode>('hide');
  const [pickerOpen, setPickerOpen] = useState(initialMode === 'practise' && initialPassage !== null);
  const [passage, setPassage] = useState<PracticePassage | null>(initialPassage);
  const [selectedFound, setSelectedFound] = useState<{ surah: number; ayah: number } | null>(null);
  const [sessionState, setSessionState] = useState<ReciteSessionState>(() => initialReciteState());
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [errorKind, setErrorKind] = useState<ReciteErrorKind | null>(null);
  const [voiceScale, setVoiceScale] = useState(1);
  const [slowListening, setSlowListening] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastPositionWallMs, setLastPositionWallMs] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [summary, setSummary] = useState<PracticeSummary | null>(null);
  const [practiceLog, setPracticeLog] = useState<PracticeLog>({});
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [announcement, setAnnouncement] = useState('');
  const [modelTier, setModelTier] = useState<'lite' | 'full'>('full');

  const tilawaRef = useRef<Tilawa | null>(null);
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stageRef = useRef<ViewStage>(stage);
  stageRef.current = stage;
  const sessionStateRef = useRef<ReciteSessionState>(sessionState);
  sessionStateRef.current = sessionState;

  // Each stage is its own screen: start it from the top, not wherever the last one was scrolled to.
  const prevStageRef = useRef<ViewStage>(stage);
  useLayoutEffect(() => {
    if (prevStageRef.current === stage) return;
    prevStageRef.current = stage;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [stage]);

  const isListening = stage === 'listening' || stage === 'found' || stage === 'follow';
  useWakeLock(isListening);

  useEffect(() => {
    setModelTier(estimateModelTier());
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

  const stopAudioOnly = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    unsubRef.current?.();
    unsubRef.current = null;
    const mic = micRef.current;
    micRef.current = null;
    if (mic) {
      await mic.stop().catch(() => undefined);
    }
    const sess = sessionRef.current;
    sessionRef.current = null;
    if (sess) {
      sess.dispose();
    }
    setVoiceScale(1);
  }, []);

  // Back to the home screen with nothing left over from the last run (its painting included).
  const goHome = useCallback(() => {
    setSelectedFound(null);
    setSummary(null);
    setErrorKind(null);
    setSessionState(initialReciteState());
    setMode('find');
    setStage('start');
  }, []);

  const disposeAll = useCallback(async () => {
    await stopAudioOnly();
    const tilawa = tilawaRef.current;
    tilawaRef.current = null;
    if (tilawa) {
      await tilawa.dispose().catch(() => undefined);
    }
  }, [stopAudioOnly]);

  // Stop mic and dispose Tilawa on unmount and when the tab is hidden.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void disposeAll();
        if (stageRef.current === 'listening' || stageRef.current === 'loading') {
          setStage('start');
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void disposeAll();
    };
  }, [disposeAll]);

  // Elapsed timer + stuck-hint ticker while in follow/practise.
  useEffect(() => {
    if (stage !== 'follow') {
      setElapsedSeconds(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      setElapsedSeconds(Math.floor((now - started) / 1000));
      setNowTick(now);
    }, 500);
    return () => window.clearInterval(id);
  }, [stage]);

  // 20 s timer in Find listening before showing "Keep going, a few more words help".
  useEffect(() => {
    if (stage !== 'listening') {
      setSlowListening(false);
      return;
    }
    const id = window.setTimeout(() => setSlowListening(true), SLOW_LOCK_MS);
    return () => window.clearTimeout(id);
  }, [stage]);

  const ensureTilawa = useCallback(async (): Promise<Tilawa> => {
    if (tilawaRef.current) return tilawaRef.current;
    if (!isBrowserSupported()) {
      setErrorKind('unsupported');
      throw new Error('unsupported');
    }
    setStage('loading');
    const controller = new AbortController();
    abortRef.current = controller;
    const tilawa = await initTilawa({
      signal: controller.signal,
      onProgress: (p) => setLoadProgress(p),
    });
    tilawaRef.current = tilawa;
    abortRef.current = null;
    return tilawa;
  }, []);

  const startFind = useCallback(async () => {
    // First, while the tap is fresh: iOS asks for the microphone only now (D-125).
    const prepared = prepareMicrophone();
    setErrorKind(null);
    setSelectedFound(null);
    setSummary(null);
    setMode('find');
    setSessionState(initialReciteState());
    setLastPositionWallMs(null);
    try {
      await stopAudioOnly();
      const tilawa = await ensureTilawa();
      const session = tilawa.startFreeRecitation();
      sessionRef.current = session;
      unsubRef.current = session.subscribe((event) => {
        setSessionState((prev) => {
          const next = reduceReciteEvent(prev, event);
          if (event.type === 'position') {
            setLastPositionWallMs(Date.now());
            if (event.state === 'locked' && next.activeWord && stageRef.current === 'listening') {
              const foundSurah = surahByNumber.get(next.activeWord.surah);
              setSelectedFound({ surah: next.activeWord.surah, ayah: next.activeWord.ayah });
              setStage('found');
              if (foundSurah) {
                setAnnouncement(
                  fill(copy.foundAnnounce ?? '', {
                    surah: foundSurah.name,
                    ayah: next.activeWord.ayah,
                  }),
                );
              }
            }
          }
          return next;
        });
      });
      const mic = await tilawa.listen(session, {
        ...(prepared ? { prepared } : {}),
        onLevel: (db) => {
          const normalized = Math.max(0, Math.min(1, (db + 55) / 45));
          setVoiceScale(1 + normalized * 0.24);
        },
      });
      micRef.current = mic;
      setStage('listening');
    } catch (error) {
      prepared?.release();
      if (error instanceof DOMException && error.name === 'AbortError') {
        setStage('start');
        return;
      }
      if (error instanceof Error && error.message === 'unsupported') {
        setErrorKind('unsupported');
      } else {
        setErrorKind(classifyReciteError(error));
      }
      setStage('error');
    }
  }, [copy.foundAnnounce, ensureTilawa, stopAudioOnly, surahByNumber]);

  const startPractise = useCallback(
    async (target: PracticePassage, vis: VisibilityMode) => {
      const prepared = prepareMicrophone();
      setPickerOpen(false);
      setErrorKind(null);
      setSummary(null);
      setMode('practise');
      setPassage(target);
      setVisibility(vis);
      setSessionState(initialReciteState());
      setLastPositionWallMs(Date.now());
      try {
        await stopAudioOnly();
        const tilawa = await ensureTilawa();
        const session = tilawa.startMemorization(
          { surah: target.surah, fromAyah: target.fromAyah, toAyah: target.toAyah },
          { confirm: { after: 'next-word' } },
        );
        sessionRef.current = session;
        unsubRef.current = session.subscribe((event) => {
          setSessionState((prev) => {
            const next = reduceReciteEvent(prev, event);
            if (event.type === 'position') {
              setLastPositionWallMs(Date.now());
            } else if (event.type === 'checker' && event.state === 'confirmed') {
              setAnnouncement(fill(copy.slipAnnounce ?? '', { ayah: event.location.ayah }));
            }
            return next;
          });
        });
        const mic = await tilawa.listen(session, {
          ...(prepared ? { prepared } : {}),
          onLevel: (db) => {
            const normalized = Math.max(0, Math.min(1, (db + 55) / 45));
            setVoiceScale(1 + normalized * 0.24);
          },
        });
        micRef.current = mic;
        setStage('follow');
      } catch (error) {
        prepared?.release();
        if (error instanceof DOMException && error.name === 'AbortError') {
          setStage('start');
          return;
        }
        if (error instanceof Error && error.message === 'unsupported') {
          setErrorKind('unsupported');
        } else {
          setErrorKind(classifyReciteError(error));
        }
        setStage('error');
      }
    },
    [copy.slipAnnounce, ensureTilawa, stopAudioOnly],
  );

  const handleStop = useCallback(async () => {
    await stopAudioOnly();
    if (mode === 'practise' && passage && stageRef.current === 'follow') {
      const current = sessionStateRef.current;
      const result = buildPracticeSummary({
        passage,
        recitedAyahs: current.recitedAyahs,
        unresolvedSlipAyahs: current.unresolvedSlipAyahs,
        slips: current.slipsByWord.values(),
        elapsedSeconds,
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
  }, [
    copy.summaryAnnounce,
    copy.summaryCleanAll,
    elapsedSeconds,
    goHome,
    mode,
    passage,
    stopAudioOnly,
    surahByNumber,
  ]);

  // Keyboard shortcuts: Space starts/stops listening; Escape stops.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pickerOpen) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const tag = target?.tagName ?? '';
      const interactive =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A';

      if (e.key === 'Escape' && (stage === 'listening' || stage === 'follow' || stage === 'loading')) {
        e.preventDefault();
        void handleStop();
        return;
      }

      if (e.key === ' ' && !interactive) {
        if (stage === 'start') {
          e.preventDefault();
          void startFind();
        } else if (stage === 'listening' || stage === 'follow') {
          e.preventDefault();
          void handleStop();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStop, pickerOpen, stage, startFind]);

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

  const handlePickHypothesis = (h: Hypothesis) => {
    const surahMeta = surahByNumber.get(h.surah);
    setSelectedFound({ surah: h.surah, ayah: h.ayah });
    setStage('found');
    if (surahMeta) {
      setAnnouncement(fill(copy.foundAnnounce ?? '', { surah: surahMeta.name, ayah: h.ayah }));
    }
  };

  const stuckHint = resolveStuckHint({
    mode,
    visibility,
    listening: stage === 'follow',
    lastPositionAt: lastPositionWallMs,
    now: nowTick,
    expected: sessionState.expectedWord,
  });

  const sceneImage = activeSurahMeta ? activeSurahMeta.image : defaultScene;
  const backdropVariant =
    stage === 'found' || stage === 'summary' ? 'left' : stage === 'start' ? 'start' : 'center';
  const sizeLabel = modelTier === 'lite' ? (copy.sizeLite ?? '25 MB') : (copy.sizeFull ?? '68 MB');
  const progressFraction = loadProgress ? Math.max(0.06, Math.min(1, loadProgress.fraction)) : 0.08;
  const progressPercent = Math.round(progressFraction * 100);
  const progressOffset = RING_CIRCUMFERENCE * (1 - progressFraction);

  const errorCopy = useMemo(() => {
    switch (errorKind) {
      case 'mic-denied':
        return { title: copy.errorMicDeniedTitle, body: copy.errorMicDeniedBody, retryable: true };
      case 'mic-unavailable':
        return { title: copy.errorMicUnavailableTitle, body: copy.errorMicUnavailableBody, retryable: true };
      case 'insecure-context':
        return { title: copy.errorInsecureTitle, body: copy.errorInsecureBody, retryable: false };
      case 'integrity-failed':
        return { title: copy.errorIntegrityTitle, body: copy.errorIntegrityBody, retryable: true };
      case 'unsupported':
        return { title: copy.errorUnsupportedTitle, body: copy.errorUnsupportedBody, retryable: false };
      default:
        return { title: copy.errorDownloadTitle, body: copy.errorDownloadBody, retryable: true };
    }
  }, [copy, errorKind]);

  return (
    <div className={styles.page}>
      {stage !== 'follow' ? <ReciteBackdrop image={sceneImage} variant={backdropVariant} /> : null}

      {stage === 'follow' && activeSurahMeta ? (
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
          copy={copy}
          displayCopy={displayCopy}
          onVisibilityChange={setVisibility}
          onStop={() => void handleStop()}
          onRetryVerses={retryVerses}
        />
      ) : (
        <div className={styles.stage} data-align={backdropVariant === 'left' ? 'left' : 'center'}>
          {stage === 'start' ? (
            <section className={styles.start} aria-label={copy.title}>
              <p className={styles.eyebrow}>{copy.eyebrow}</p>
              <h1 className={styles.heading}>{copy.title}</h1>

              <div className={styles.orbWrap}>
                <button
                  type="button"
                  className={styles.orb}
                  onClick={() => void startFind()}
                  aria-label={copy.findMicAria}
                >
                  <span className={styles.orbRing} aria-hidden="true" />
                  <Icon name="mic" size={44} />
                </button>
              </div>

              <p className={styles.privacyLine}>{copy.privacyLine}</p>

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
                                void startPractise(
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

          {stage === 'loading' ? (
            <section className={styles.orbScreen} aria-busy="true">
              <div className={styles.progressOrbWrap}>
                <svg
                  className={styles.progressSvg}
                  viewBox="0 0 152 152"
                  role="progressbar"
                  aria-label={copy.loadingProgressAria}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercent}
                >
                  <circle className={styles.progressTrack} cx="76" cy="76" r={RING_RADIUS} />
                  <circle
                    className={styles.progressArc}
                    cx="76"
                    cy="76"
                    r={RING_RADIUS}
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={progressOffset}
                  />
                </svg>
                <div className={styles.orbStatic} aria-hidden="true">
                  <Icon name="mic" size={44} />
                </div>
              </div>
              <p className={styles.orbLead}>
                {loadProgress?.fromCache
                  ? copy.loadingCached
                  : fill(copy.loadingTitle ?? '', { size: sizeLabel })}
              </p>
              <button type="button" className={styles.textCancelBtn} onClick={() => void handleStop()}>
                {copy.loadingCancel}
              </button>
              {!loadProgress?.fromCache && data.waitItems.length > 0 ? (
                <WaitReel items={data.waitItems} copy={data.waitCopy} />
              ) : null}
            </section>
          ) : null}

          {stage === 'listening' ? (
            <section className={styles.orbScreen} aria-label={copy.listeningPrompt}>
              <button
                type="button"
                className={styles.orb}
                data-live="true"
                style={{ '--voice-scale': voiceScale } as CSSProperties}
                onClick={() => void handleStop()}
                aria-label={copy.stopMicAria}
              >
                <span className={styles.orbRing} aria-hidden="true" />
                <Icon name="mic" size={44} />
              </button>

              <p className={styles.orbLead}>
                {sessionState.trackerState === 'lost' || slowListening
                  ? copy.listeningSlow
                  : copy.listeningPrompt}
              </p>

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
                          onClick={() => handlePickHypothesis(h)}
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

          {stage === 'found' && activeSurahMeta && selectedFound ? (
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
              onKeepReciting={() => setStage('follow')}
              onBookmark={() => void handleBookmarkFound()}
              onRetryVerses={retryVerses}
              onReset={() => void startFind()}
              onBack={() => {
                void stopAudioOnly();
                goHome();
              }}
            />
          ) : null}

          {stage === 'summary' && summary && activeSurahMeta ? (
            <PracticeSummaryCard
              surah={activeSurahMeta}
              summary={summary}
              verses={verses}
              copy={copy}
              onPractiseSlips={(slipRange) => void startPractise(slipRange, 'hide')}
              onDone={goHome}
            />
          ) : null}

          {stage === 'error' ? (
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
                        void startPractise(passage, visibility);
                      } else {
                        void startFind();
                      }
                    }}
                  >
                    {copy.errorRetry}
                  </button>
                ) : null}
                <button type="button" className={styles.textCancelBtn} onClick={goHome}>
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
        onStart={(p, vis) => void startPractise(p, vis)}
        onClose={() => setPickerOpen(false)}
      />

      <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
