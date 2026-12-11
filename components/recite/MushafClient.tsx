'use client';

import type { LoadProgress, Microphone, Tilawa, TilawaSession } from '@tilawa/core';
import Link from 'next/link';
import { type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { fetchWithRetry } from '@/lib/async/fetch-retry';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { VersePage } from '@/lib/qf/types';
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import type { MushafShellData } from '@/lib/recite/load-mushaf-data';
import { MUSHAF_PAGES, type MushafPagePayload } from '@/lib/recite/mushaf-lines';
import { readLastMushafPage, writeLastMushafPage } from '@/lib/recite/mushaf-page-store';
import {
  adjacentPagesToPreload,
  clampMushafPage,
  nextSpreadPage,
  prevSpreadPage,
  spreadForPage,
  turnDecision,
} from '@/lib/recite/mushaf-spread';
import { initialReciteState, type ReciteSessionState, reduceReciteEvent } from '@/lib/recite/state';
import {
  classifyReciteError,
  estimateModelTier,
  initTilawa,
  isBrowserSupported,
} from '@/lib/recite/tilawa-client';
import type { ReciteErrorKind } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './MushafClient.module.css';
import { MushafPageSheet } from './MushafPageSheet';
import { ReciteBackdrop } from './ReciteBackdrop';

const TURN_DURATION_MS = 550;
const SWIPE_THRESHOLD_PX = 50;

interface MushafClientProps {
  data: MushafShellData;
  initialPage: number | null;
}

type TurnAnim = 'turn-next' | 'turn-prev' | 'fade' | null;

export function MushafClient({ data, initialPage }: MushafClientProps) {
  const { surahs, mushafScene, surahStartPages, bismillahText, juzStartPages, copy } = data;
  const progress = useProgress();
  const toast = useToast();

  const surahByNumber = useMemo(() => new Map(surahs.map((s) => [s.number, s])), [surahs]);

  const [currentPage, setCurrentPage] = useState<number>(() => clampMushafPage(initialPage ?? 1));
  const [twoPage, setTwoPage] = useState(false);
  const [pages, setPages] = useState<ReadonlyMap<number, MushafPagePayload>>(new Map());
  const [loadingPages, setLoadingPages] = useState<ReadonlySet<number>>(new Set());
  const [errorPages, setErrorPages] = useState<ReadonlySet<number>>(new Set());
  const [turnAnim, setTurnAnim] = useState<TurnAnim>(null);
  const [hideWords, setHideWords] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpPageInput, setJumpPageInput] = useState(String(initialPage ?? 1));
  const [selectedAyah, setSelectedAyah] = useState<{ key: string; surah: number; ayah: number } | null>(null);
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [micStatus, setMicStatus] = useState<'idle' | 'loading' | 'listening' | 'error'>('idle');
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [errorKind, setErrorKind] = useState<ReciteErrorKind | null>(null);
  const [sessionState, setSessionState] = useState<ReciteSessionState>(() => initialReciteState());
  const [announcement, setAnnouncement] = useState('');
  const [modelTier, setModelTier] = useState<'lite' | 'full'>('full');

  const cacheRef = useRef<Map<number, MushafPagePayload>>(new Map());
  const inflightRef = useRef<Set<number>>(new Set());
  const ayahPageCacheRef = useRef<Map<string, number>>(new Map());
  const tilawaRef = useRef<Tilawa | null>(null);
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const turnTimerRef = useRef<number>(0);
  const swipeStartX = useRef<number | null>(null);
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;
  const twoPageRef = useRef(twoPage);
  twoPageRef.current = twoPage;

  useWakeLock(micStatus === 'listening');

  // Restore last visited page when no `?page=N` query param was given.
  useEffect(() => {
    setModelTier(estimateModelTier());
    if (initialPage === null) {
      const saved = readLastMushafPage();
      if (saved !== null) {
        setCurrentPage(saved);
        setJumpPageInput(String(saved));
      }
    }
  }, [initialPage]);

  // Persist last page on this device.
  useEffect(() => {
    writeLastMushafPage(currentPage);
    setJumpPageInput(String(currentPage));
  }, [currentPage]);

  // Track two-page desktop spread breakpoint (>= 1100px).
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1100px)');
    const update = () => setTwoPage(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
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

  const fetchPage = useCallback(async (pageNum: number, force = false) => {
    if (pageNum < 1 || pageNum > MUSHAF_PAGES) return;
    if (!force && cacheRef.current.has(pageNum)) return;
    if (inflightRef.current.has(pageNum)) return;

    inflightRef.current.add(pageNum);
    setLoadingPages((prev) => new Set(prev).add(pageNum));
    setErrorPages((prev) => {
      if (!prev.has(pageNum)) return prev;
      const next = new Set(prev);
      next.delete(pageNum);
      return next;
    });

    try {
      const res = await fetchWithRetry(`/api/mushaf/${pageNum}`);
      if (!res.ok) throw new Error(`mushaf ${res.status}`);
      const payload = (await res.json()) as MushafPagePayload;
      cacheRef.current.set(pageNum, payload);
      // Index every ayah on this page for instant recitation page lookup.
      for (const line of payload.lines) {
        if (line.kind === 'words') {
          for (const w of line.words) {
            ayahPageCacheRef.current.set(`${w.surah}:${w.ayah}`, pageNum);
          }
        }
      }
      setPages(new Map(cacheRef.current));
    } catch {
      setErrorPages((prev) => new Set(prev).add(pageNum));
    } finally {
      inflightRef.current.delete(pageNum);
      setLoadingPages((prev) => {
        const next = new Set(prev);
        next.delete(pageNum);
        return next;
      });
    }
  }, []);

  const spread = useMemo(() => spreadForPage(currentPage, twoPage), [currentPage, twoPage]);

  // Load current spread and preload one spread either side.
  useEffect(() => {
    const toLoad = [spread.rightPage];
    if (spread.leftPage !== null) toLoad.push(spread.leftPage);
    for (const p of toLoad) void fetchPage(p);
    for (const p of adjacentPagesToPreload(currentPage, twoPage)) void fetchPage(p);
  }, [currentPage, fetchPage, spread.leftPage, spread.rightPage, twoPage]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = clampMushafPage(target);
      const decision = turnDecision(currentPageRef.current, clamped, twoPageRef.current);
      if (decision === 'none') return;

      window.clearTimeout(turnTimerRef.current);
      setTurnAnim(decision);
      setSelectedAyah(null);
      setJumpOpen(false);
      setCurrentPage(clamped);
      setAnnouncement(fill(copy.mushafPageTurnAnnounce ?? 'Page {n}', { n: clamped }));

      turnTimerRef.current = window.setTimeout(() => {
        setTurnAnim(null);
      }, TURN_DURATION_MS);
    },
    [copy.mushafPageTurnAnnounce],
  );

  const goNext = useCallback(() => {
    const next = nextSpreadPage(currentPageRef.current, twoPageRef.current);
    if (next !== null) goToPage(next);
  }, [goToPage]);

  const goPrev = useCallback(() => {
    const prev = prevSpreadPage(currentPageRef.current, twoPageRef.current);
    if (prev !== null) goToPage(prev);
  }, [goToPage]);

  const stopMic = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    unsubRef.current?.();
    unsubRef.current = null;
    const mic = micRef.current;
    micRef.current = null;
    if (mic) await mic.stop().catch(() => undefined);
    const sess = sessionRef.current;
    sessionRef.current = null;
    if (sess) sess.dispose();
    setMicStatus('idle');
  }, []);

  const disposeAll = useCallback(async () => {
    await stopMic();
    const tilawa = tilawaRef.current;
    tilawaRef.current = null;
    if (tilawa) await tilawa.dispose().catch(() => undefined);
  }, [stopMic]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') void disposeAll();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearTimeout(turnTimerRef.current);
      void disposeAll();
    };
  }, [disposeAll]);

  // Look up the QF page_number for a locked ayah and turn to its spread automatically.
  const followAyahPage = useCallback(
    async (surah: number, ayah: number) => {
      const key = `${surah}:${ayah}`;
      const known = ayahPageCacheRef.current.get(key);
      if (known !== undefined) {
        goToPage(known);
        return;
      }
      try {
        const apiPage = Math.max(1, Math.floor((ayah - 1) / 50) + 1);
        const res = await fetchWithRetry(`/api/verses/${surah}/${apiPage}`);
        if (!res.ok) return;
        const versePage = (await res.json()) as VersePage;
        for (const v of versePage.verses) {
          ayahPageCacheRef.current.set(v.key, v.page);
        }
        const resolved = ayahPageCacheRef.current.get(key);
        if (resolved !== undefined) goToPage(resolved);
      } catch {
        // Keep current page if lookup fails.
      }
    },
    [goToPage],
  );

  const toggleMic = useCallback(async () => {
    if (micStatus === 'listening' || micStatus === 'loading') {
      await stopMic();
      return;
    }
    setErrorKind(null);
    setSessionState(initialReciteState());
    try {
      if (!tilawaRef.current) {
        if (!isBrowserSupported()) {
          setErrorKind('unsupported');
          setMicStatus('error');
          return;
        }
        setMicStatus('loading');
        const controller = new AbortController();
        abortRef.current = controller;
        const tilawa = await initTilawa({
          signal: controller.signal,
          onProgress: (p) => setLoadProgress(p),
        });
        tilawaRef.current = tilawa;
        abortRef.current = null;
      }

      const tilawa = tilawaRef.current;
      if (!tilawa) return;
      const session = tilawa.startFreeRecitation();
      sessionRef.current = session;
      unsubRef.current = session.subscribe((event) => {
        setSessionState((prev) => {
          const next = reduceReciteEvent(prev, event);
          if (event.type === 'position' && event.state === 'locked' && next.activeWord) {
            void followAyahPage(next.activeWord.surah, next.activeWord.ayah);
          } else if (event.type === 'checker' && event.state === 'confirmed') {
            setAnnouncement(fill(copy.slipAnnounce ?? '', { ayah: event.location.ayah }));
          }
          return next;
        });
      });

      const mic = await tilawa.listen(session);
      micRef.current = mic;
      setMicStatus('listening');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMicStatus('idle');
        return;
      }
      setErrorKind(classifyReciteError(error));
      setMicStatus('error');
    }
  }, [copy.slipAnnounce, followAyahPage, micStatus, stopMic]);

  // Keyboard navigation: ArrowLeft advances RTL, ArrowRight goes back, Escape closes popovers/mic.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          setJumpOpen(false);
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        if (selectedAyah) setSelectedAyah(null);
        else if (jumpOpen) setJumpOpen(false);
        else if (micStatus === 'listening' || micStatus === 'loading') void stopMic();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, jumpOpen, micStatus, selectedAyah, stopMic]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swipeStartX.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    // RTL book: swiping right pulls the next page from the left; swiping left returns to previous.
    if (dx > 0) goNext();
    else goPrev();
  };

  const handleBookmarkAyah = async () => {
    if (!selectedAyah) return;
    const nextVal = !bookmarks.has(selectedAyah.key);
    try {
      const saved = await progress.setBookmark(selectedAyah.key, nextVal);
      setBookmarks((prev) => {
        const next = new Set(prev);
        if (saved) next.add(selectedAyah.key);
        else next.delete(selectedAyah.key);
        return next;
      });
      toast({
        message: saved
          ? `${copy.mushafActionBookmarked} · ${selectedAyah.key}`
          : `${copy.mushafActionBookmark} · ${selectedAyah.key}`,
      });
    } catch {
      // Quietly ignore.
    }
  };

  const rightData = pages.get(spread.rightPage) ?? null;
  const leftData = spread.leftPage !== null ? (pages.get(spread.leftPage) ?? null) : null;
  const primarySurahNum = rightData?.surahs[0] ?? leftData?.surahs[0] ?? null;
  const primarySurah = primarySurahNum ? (surahByNumber.get(primarySurahNum) ?? null) : null;
  const juzNumber = rightData?.juz ?? leftData?.juz ?? 1;

  const contextWhere = primarySurah
    ? [primarySurah.place === 'madinah' ? copy.placeMadinah : copy.placeMakkah, primarySurah.year]
        .filter(Boolean)
        .join(', ')
    : '';

  const pageMetaText =
    spread.leftPage !== null
      ? fill(copy.mushafSpreadMeta ?? '', {
          right: spread.rightPage,
          left: spread.leftPage,
          juz: juzNumber,
        })
      : fill(copy.mushafPageMeta ?? '', { page: spread.rightPage, juz: juzNumber });

  const canPrev = prevSpreadPage(currentPage, twoPage) !== null;
  const canNext = nextSpreadPage(currentPage, twoPage) !== null;
  const sizeLabel = modelTier === 'lite' ? (copy.sizeLite ?? '25 MB') : (copy.sizeFull ?? '68 MB');

  const errorBannerText =
    errorKind === 'mic-denied'
      ? copy.errorMicDeniedBody
      : errorKind === 'mic-unavailable'
        ? copy.errorMicUnavailableBody
        : errorKind === 'insecure-context'
          ? copy.errorInsecureBody
          : copy.errorDownloadBody;

  return (
    <div className={styles.page}>
      <h1 className={styles.srOnly}>{copy.mushafMetaTitle}</h1>
      <ReciteBackdrop image={primarySurah?.image ?? mushafScene} variant="dense" />

      <div className={styles.stage}>
        {primarySurah ? (
          <Link href={`/quran/${primarySurah.number}#story`} className={styles.contextPill}>
            <span>
              {fill(copy.mushafContextPill ?? '', {
                surah: primarySurah.name,
                where: contextWhere,
              })}
            </span>
            <Icon name="arrow" size={14} />
          </Link>
        ) : (
          <div className={styles.contextSpacer} />
        )}

        {micStatus === 'loading' ? (
          <div className={styles.statusBanner} role="status">
            <span>
              {loadProgress?.fromCache
                ? copy.loadingCached
                : fill(copy.loadingTitle ?? '', { size: sizeLabel })}
            </span>
            {loadProgress && !loadProgress.fromCache ? (
              <span className={styles.pct}>{Math.round(loadProgress.fraction * 100)}%</span>
            ) : null}
          </div>
        ) : null}

        {micStatus === 'error' && errorKind ? (
          <div className={styles.statusBanner} role="alert">
            <span>{errorBannerText}</span>
            <button type="button" className={styles.bannerBtn} onClick={() => void toggleMic()}>
              {copy.errorRetry}
            </button>
          </div>
        ) : null}

        <div className={styles.bookRow}>
          <button
            type="button"
            className={styles.navArrow}
            disabled={!canNext}
            onClick={goNext}
            aria-label={copy.mushafNextPageAria}
          >
            <Icon name="left" size={20} />
          </button>

          <div
            className={styles.book}
            data-spread={twoPage ? 'two' : 'one'}
            data-turn={turnAnim ?? undefined}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
          >
            {twoPage && spread.leftPage !== null ? (
              <MushafPageSheet
                pageNumber={spread.leftPage}
                side="left"
                data={leftData}
                loading={loadingPages.has(spread.leftPage)}
                error={errorPages.has(spread.leftPage)}
                surahByNumber={surahByNumber}
                bismillahText={bismillahText}
                hideWords={hideWords}
                activeWord={sessionState.activeWord}
                clearedWords={sessionState.clearedWords}
                slipsByWord={sessionState.slipsByWord}
                copy={copy}
                onSelectAyah={(key, surah, ayah) => setSelectedAyah({ key, surah, ayah })}
                onRetry={(p) => void fetchPage(p, true)}
                onEdgeTurn={canNext ? goNext : undefined}
                edgeTurnLabel={copy.mushafNextPageAria}
              />
            ) : null}

            <MushafPageSheet
              pageNumber={spread.rightPage}
              side={twoPage ? 'right' : 'single'}
              data={rightData}
              loading={loadingPages.has(spread.rightPage)}
              error={errorPages.has(spread.rightPage)}
              surahByNumber={surahByNumber}
              bismillahText={bismillahText}
              hideWords={hideWords}
              activeWord={sessionState.activeWord}
              clearedWords={sessionState.clearedWords}
              slipsByWord={sessionState.slipsByWord}
              copy={copy}
              onSelectAyah={(key, surah, ayah) => setSelectedAyah({ key, surah, ayah })}
              onRetry={(p) => void fetchPage(p, true)}
              onEdgeTurn={twoPage && canPrev ? goPrev : undefined}
              edgeTurnLabel={copy.mushafPrevPageAria}
            />
          </div>

          <button
            type="button"
            className={styles.navArrow}
            disabled={!canPrev}
            onClick={goPrev}
            aria-label={copy.mushafPrevPageAria}
          >
            <Icon name="right" size={20} />
          </button>
        </div>

        {selectedAyah ? (
          <div className={styles.ayahPopover} role="dialog" aria-label={selectedAyah.key}>
            <div className={styles.popoverHead}>
              <span className={styles.popoverKey}>{selectedAyah.key}</span>
              <button
                type="button"
                className={styles.popoverClose}
                aria-label={copy.pickerCloseAria}
                onClick={() => setSelectedAyah(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className={styles.popoverActions}>
              <Link
                href={`/quran/${selectedAyah.surah}#ayah-${selectedAyah.ayah}`}
                className={styles.popoverLink}
              >
                <Icon name="quran" size={15} />
                <span>{copy.mushafActionReader}</span>
              </Link>
              <Link
                href={`/quran/${selectedAyah.surah}#tafsir-${selectedAyah.ayah}`}
                className={styles.popoverLink}
              >
                <Icon name="tafsir" size={15} />
                <span>{copy.mushafActionTafsir}</span>
              </Link>
              <button type="button" className={styles.popoverLink} onClick={() => void handleBookmarkAyah()}>
                <Icon name="bookmark" size={15} filled={bookmarks.has(selectedAyah.key)} />
                <span>
                  {bookmarks.has(selectedAyah.key) ? copy.mushafActionBookmarked : copy.mushafActionBookmark}
                </span>
              </button>
              <Link href={`/quran/${selectedAyah.surah}#story`} className={styles.popoverLink}>
                <Icon name="story" size={15} />
                <span>{copy.mushafActionStory}</span>
              </Link>
            </div>
          </div>
        ) : null}

        <div className={styles.capsuleWrap}>
          {jumpOpen ? (
            <div className={styles.jumpPopover} role="dialog" aria-label={copy.mushafJumpTitle}>
              <label className={styles.jumpField}>
                <span className={styles.jumpLabel}>{copy.mushafJumpSurah}</span>
                <select
                  className={styles.jumpSelect}
                  value={primarySurahNum ?? 1}
                  onChange={(e) => {
                    const s = Number(e.target.value);
                    const startPage = surahStartPages[s];
                    if (startPage) goToPage(startPage);
                  }}
                >
                  {surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.jumpField}>
                <span className={styles.jumpLabel}>{copy.mushafJumpJuz}</span>
                <select
                  className={styles.jumpSelect}
                  value={juzNumber}
                  onChange={(e) => {
                    const j = Number(e.target.value);
                    const p = juzStartPages[j - 1];
                    if (p) goToPage(p);
                  }}
                >
                  {juzStartPages.map((startP, idx) => (
                    <option key={startP} value={idx + 1}>
                      Juz {idx + 1} (p. {startP})
                    </option>
                  ))}
                </select>
              </label>

              <form
                className={styles.jumpPageForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  const p = Number(jumpPageInput);
                  if (Number.isFinite(p)) goToPage(p);
                }}
              >
                <label className={styles.jumpField}>
                  <span className={styles.jumpLabel}>{copy.mushafJumpPage}</span>
                  <div className={styles.jumpRow}>
                    <input
                      type="number"
                      min={1}
                      max={MUSHAF_PAGES}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      className={styles.jumpInput}
                    />
                    <button type="submit" className={styles.jumpGoBtn}>
                      {copy.mushafJumpGo}
                    </button>
                  </div>
                </label>
              </form>
            </div>
          ) : null}

          <div className={styles.capsule} role="toolbar" aria-label={copy.mushafMetaTitle}>
            <button
              type="button"
              className={styles.capIconBtn}
              disabled={!canNext}
              onClick={goNext}
              aria-label={copy.mushafNextPageAria}
            >
              <Icon name="left" size={17} />
            </button>
            <button
              type="button"
              className={styles.capIconBtn}
              disabled={!canPrev}
              onClick={goPrev}
              aria-label={copy.mushafPrevPageAria}
            >
              <Icon name="right" size={17} />
            </button>

            <span className={styles.metaText}>{pageMetaText}</span>

            <button
              type="button"
              className={styles.capBtn}
              aria-expanded={jumpOpen}
              onClick={() => setJumpOpen((o) => !o)}
            >
              <span>{copy.mushafJumpLabel}</span>
            </button>

            <button
              type="button"
              className={styles.micCapBtn}
              data-live={micStatus === 'listening' || undefined}
              aria-pressed={micStatus === 'listening'}
              aria-label={micStatus === 'listening' ? copy.mushafMicStopAria : copy.mushafMicStartAria}
              onClick={() => void toggleMic()}
            >
              <Icon name="mic" size={17} />
            </button>

            <button
              type="button"
              className={styles.capBtn}
              aria-pressed={hideWords}
              aria-label={hideWords ? copy.mushafShowWords : copy.mushafHideWords}
              data-active={hideWords || undefined}
              onClick={() => setHideWords((h) => !h)}
            >
              <Icon name={hideWords ? 'eye' : 'eyeOff'} size={15} />
              <span className={styles.capLabel}>
                {hideWords ? copy.mushafShowWords : copy.mushafHideWords}
              </span>
            </button>
          </div>
        </div>
      </div>

      <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
