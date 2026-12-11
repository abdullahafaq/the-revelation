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
import { createPortal } from 'react-dom';
import { Moment } from '@/components/reader/Moment';
import { Icon } from '@/components/ui/Icon';
import { ShortcutsDialog } from '@/components/ui/ShortcutsDialog';
import { useToast } from '@/components/ui/Toast';
import { fetchWithRetry } from '@/lib/async/fetch-retry';
import type { ShortcutsDialogData } from '@/lib/content/shortcuts';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Verse, VersePage } from '@/lib/qf/types';
import type { MomentData } from '@/lib/reader/types';
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import type { MushafShellData } from '@/lib/recite/load-mushaf-data';
import { PLAIN_BACKDROP, readMushafBackdrop, saveMushafBackdrop } from '@/lib/recite/mushaf-backdrop';
import {
  type BookZoomTransform,
  computeLineZoomTransform,
  computeMushafWindow,
  computePageStackThickness,
  formatMushafSessionSummary,
  needsMushafRewindow,
} from '@/lib/recite/mushaf-book';
import { MUSHAF_PAGES, type MushafPagePayload } from '@/lib/recite/mushaf-lines';
import { readLastMushafPage, writeLastMushafPage } from '@/lib/recite/mushaf-page-store';
import {
  clampMushafPage,
  nextSpreadPage,
  prevSpreadPage,
  spreadForPage,
  turnDecision,
} from '@/lib/recite/mushaf-spread';
import { frequentSlips, readPracticeLog, recordPracticeRun } from '@/lib/recite/practice-log';
import { initialReciteState, type ReciteSessionState, reduceReciteEvent } from '@/lib/recite/state';
import {
  classifyReciteError,
  estimateModelTier,
  initTilawa,
  isBrowserSupported,
  prepareMicrophone,
} from '@/lib/recite/tilawa-client';
import type { ReciteErrorKind } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import { MODAL_OPEN } from '@/lib/ui/modal';
import styles from './MushafClient.module.css';
import { MushafPageSheet } from './MushafPageSheet';
import { ReciteBackdrop } from './ReciteBackdrop';
import { WaitReel } from './WaitReel';

const PAGE_RATIO = 3 / 4.6;
const FLIP_MS = 620;
/** How long the camera waits after a page turn before framing the new line. */
const PAGE_TURN_SETTLE_MS = FLIP_MS + 80;
/** The story pane shows from this width (matches the CSS breakpoint) at --mushaf-pane-w. */
const PANE_MIN_WIDTH = 1280;
const PANE_WIDTH = 248;

interface PageFlipInstance {
  loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
  flipNext(corner?: 'top' | 'bottom'): void;
  flipPrev(corner?: 'top' | 'bottom'): void;
  turnToPage(pageIndex: number): void;
  getCurrentPageIndex(): number;
  on(event: string, cb: (e: { data: number | string }) => void): void;
  destroy(): void;
}

interface MushafClientProps {
  data: MushafShellData;
  initialPage: number | null;
  shortcuts: ShortcutsDialogData;
}

export function MushafClient({ data, initialPage, shortcuts }: MushafClientProps) {
  const { surahs, backdrops, surahStartPages, bismillahText, juzStartPages, copy } = data;
  // What sits behind the book: one of the offered paintings or Plain, remembered on this device.
  const [backdropId, setBackdropId] = useState<string | null>(null);
  const [backdropOpen, setBackdropOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useEffect(() => {
    setBackdropId(readMushafBackdrop(backdrops.map((b) => b.id)));
  }, [backdrops]);
  const chooseBackdrop = (id: string) => {
    setBackdropId(id);
    saveMushafBackdrop(id);
  };
  const backdropImage =
    backdropId === PLAIN_BACKDROP
      ? null
      : ((backdrops.find((b) => b.id === backdropId) ?? backdrops[0])?.image ?? null);
  const progress = useProgress();
  const toast = useToast();

  const surahByNumber = useMemo(() => new Map(surahs.map((s) => [s.number, s])), [surahs]);

  const [currentPage, setCurrentPage] = useState<number>(() => clampMushafPage(initialPage ?? 1));
  const [windowAnchor, setWindowAnchor] = useState<number>(() => clampMushafPage(initialPage ?? 1));
  const [twoPage, setTwoPage] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [bookDims, setBookDims] = useState<{ pageW: number; pageH: number }>({ pageW: 420, pageH: 644 });
  const [fadingJump, setFadingJump] = useState(false);
  const [pages, setPages] = useState<ReadonlyMap<number, MushafPagePayload>>(new Map());
  const [loadingPages, setLoadingPages] = useState<ReadonlySet<number>>(new Set());
  const [errorPages, setErrorPages] = useState<ReadonlySet<number>>(new Set());
  const [hideWords, setHideWords] = useState(false);
  const [showSlips, setShowSlips] = useState(true);
  const [frequentSlipKeys, setFrequentSlipKeys] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    setFrequentSlipKeys(new Set(frequentSlips(readPracticeLog()).keys()));
  }, []);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [zoomTransform, setZoomTransform] = useState<BookZoomTransform>({
    scale: 1,
    translateX: 0,
    translateY: 0,
  });
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpPageInput, setJumpPageInput] = useState(String(initialPage ?? 1));
  const [selectedAyah, setSelectedAyah] = useState<{ key: string; surah: number; ayah: number } | null>(null);
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [micStatus, setMicStatus] = useState<'idle' | 'loading' | 'listening' | 'error'>('idle');
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [errorKind, setErrorKind] = useState<ReciteErrorKind | null>(null);
  const [sessionState, setSessionState] = useState<ReciteSessionState>(() => initialReciteState());
  const [endSummaryText, setEndSummaryText] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [modelTier, setModelTier] = useState<'lite' | 'full'>('full');

  const stageRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  // The line the camera last framed, and the page it was on: the camera moves only when either changes.
  const lastZoomLine = useRef<HTMLElement | null>(null);
  const lastZoomPage = useRef<number | null>(null);
  const flipMountRef = useRef<HTMLDivElement>(null);
  const [flipSlots, setFlipSlots] = useState<ReadonlyMap<number, HTMLElement>>(new Map());
  const pageFlipRef = useRef<PageFlipInstance | null>(null);
  const cacheRef = useRef<Map<number, MushafPagePayload>>(new Map());
  const inflightRef = useRef<Set<number>>(new Set());
  const ayahPageCacheRef = useRef<Map<string, number>>(new Map());
  const tilawaRef = useRef<Tilawa | null>(null);
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionStateRef = useRef(sessionState);
  sessionStateRef.current = sessionState;
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;
  const twoPageRef = useRef(twoPage);
  twoPageRef.current = twoPage;

  // Keep the screen awake while the mushaf is open (and listening); releases on hide or exit (D-133).
  useWakeLock(true);

  // Restore last visited page when no `?page=N` query param was given.
  useEffect(() => {
    setModelTier(estimateModelTier());
    if (initialPage === null) {
      const saved = readLastMushafPage();
      if (saved !== null) {
        setCurrentPage(saved);
        setWindowAnchor(saved);
        setJumpPageInput(String(saved));
      }
    }
  }, [initialPage]);

  // Persist last page on this device.
  useEffect(() => {
    writeLastMushafPage(currentPage);
    setJumpPageInput(String(currentPage));
  }, [currentPage]);

  // Track two-page desktop spread breakpoint (>= 1100px), reduced motion, and viewport-fitted book dimensions.
  useEffect(() => {
    const mqWide = window.matchMedia('(min-width: 1100px)');
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const recompute = () => {
      const wide = mqWide.matches;
      setTwoPage(wide);
      setReducedMotion(mqReduced.matches);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Reserve the nav, the top row, and the toolbar with its raised mic, so the whole book and the bar
      // fit one screen at 1440x900 and 390x844; wide screens also keep a gutter on each side for the
      // story pane (the book stays centred, so both sides are reserved).
      const withPane = vw >= PANE_MIN_WIDTH;
      const availH = Math.max(380, Math.min(vh * 0.86, vh - (wide ? 272 : 244)));
      const availW = Math.max(280, vw - (withPane ? 2 * (PANE_WIDTH + 40) : wide ? 120 : 28));
      const maxPageWByHeight = availH * PAGE_RATIO;
      const maxPageWByWidth = wide ? (availW - 44) / 2 : availW - 24;
      const pageW = Math.floor(Math.max(220, Math.min(maxPageWByHeight, maxPageWByWidth, 560)));
      const pageH = Math.floor(pageW / PAGE_RATIO);
      setBookDims({ pageW, pageH });
    };
    recompute();
    mqWide.addEventListener('change', recompute);
    mqReduced.addEventListener('change', recompute);
    window.addEventListener('resize', recompute);
    return () => {
      mqWide.removeEventListener('change', recompute);
      mqReduced.removeEventListener('change', recompute);
      window.removeEventListener('resize', recompute);
    };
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
  const mushafWindow = useMemo(() => computeMushafWindow(windowAnchor, twoPage, 4), [windowAnchor, twoPage]);

  // Fetch all pages in the active ±4 window so curls always reveal loaded pages.
  useEffect(() => {
    for (const p of mushafWindow.pages) void fetchPage(p);
  }, [fetchPage, mushafWindow]);

  // Mount / re-mount StPageFlip whenever the page window, orientation, or dimensions change.
  // Each page container is created imperatively and populated via `createPortal`, so React and
  // StPageFlip never conflict over DOM ownership.
  useEffect(() => {
    if (reducedMotion) {
      pageFlipRef.current = null;
      setFlipSlots(new Map());
      return;
    }
    const mountEl = flipMountRef.current;
    if (!mountEl) return;

    let cancelled = false;
    let instance: PageFlipInstance | null = null;
    let hostEl: HTMLDivElement | null = null;

    const setup = async () => {
      const { PageFlip } = await import('page-flip');
      if (cancelled) return;

      hostEl = document.createElement('div');
      hostEl.className = styles.flipHost ?? '';
      mountEl.innerHTML = '';
      mountEl.appendChild(hostEl);

      const slots: HTMLDivElement[] = [];
      const slotMap = new Map<number, HTMLElement>();
      for (const p of mushafWindow.pages) {
        const slot = document.createElement('div');
        slot.className = styles.flipSlot ?? '';
        slot.dataset.flipSlot = String(p);
        slots.push(slot);
        slotMap.set(p, slot);
      }

      const startSpread = spreadForPage(currentPageRef.current, twoPage);
      const startAnchor =
        twoPage && startSpread.leftPage !== null ? startSpread.leftPage : startSpread.rightPage;
      const startIndex = Math.max(0, mushafWindow.pages.indexOf(startAnchor));

      const pf = new PageFlip(hostEl, {
        width: bookDims.pageW,
        height: bookDims.pageH,
        size: 'fixed',
        usePortrait: !twoPage,
        showCover: false,
        startPage: startIndex,
        flippingTime: FLIP_MS,
        drawShadow: true,
        maxShadowOpacity: 0.42,
        showPageCorners: true,
        mobileScrollSupport: false,
        useMouseEvents: true,
        clickEventForward: true,
        autoSize: false,
      }) as unknown as PageFlipInstance;

      pf.loadFromHTML(slots);
      instance = pf;
      pageFlipRef.current = pf;
      setFlipSlots(slotMap);

      pf.on('flip', (ev) => {
        const idx = typeof ev.data === 'number' ? ev.data : Number(ev.data);
        const landedLeftOrSingle = mushafWindow.pages[idx];
        if (landedLeftOrSingle === undefined) return;
        // In two-page RTL, StPageFlip reports the left-page index (`even`), while our canonical
        // spread page is the right-hand odd page (`even - 1`).
        const canonical = twoPage ? Math.max(1, landedLeftOrSingle - 1) : landedLeftOrSingle;
        if (canonical !== currentPageRef.current) {
          setCurrentPage(canonical);
          setSelectedAyah(null);
          setAnnouncement(fill(copy.mushafPageTurnAnnounce ?? 'Page {n}', { n: canonical }));
        }
        if (needsMushafRewindow(canonical, mushafWindow, twoPage)) {
          window.setTimeout(() => {
            setWindowAnchor(canonical);
          }, 80);
        }
      });
    };

    void setup();

    return () => {
      cancelled = true;
      pageFlipRef.current = null;
      setFlipSlots(new Map());
      if (instance) {
        try {
          instance.destroy();
        } catch {
          // Ignore teardown errors if host already removed.
        }
      } else if (hostEl) {
        hostEl.remove();
      }
    };
  }, [bookDims.pageW, bookDims.pageH, reducedMotion, twoPage, mushafWindow, copy.mushafPageTurnAnnounce]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = clampMushafPage(target);
      const decision = turnDecision(currentPageRef.current, clamped, twoPageRef.current);
      if (decision === 'none') return;

      setSelectedAyah(null);
      setJumpOpen(false);

      const pf = pageFlipRef.current;
      if (!reducedMotion && pf && (decision === 'turn-next' || decision === 'turn-prev')) {
        // In RTL descending array: advancing forward (next spread) flips the LEFT page right (`flipPrev`).
        if (decision === 'turn-next') {
          pf.flipPrev('bottom');
        } else {
          pf.flipNext('bottom');
        }
        return;
      }

      // Multi-spread jump (or reduced motion): quick crossfade and re-window cleanly.
      setFadingJump(true);
      setCurrentPage(clamped);
      setWindowAnchor(clamped);
      setAnnouncement(fill(copy.mushafPageTurnAnnounce ?? 'Page {n}', { n: clamped }));
      window.setTimeout(() => setFadingJump(false), 240);
    },
    [copy.mushafPageTurnAnnounce, reducedMotion],
  );

  const goNext = useCallback(() => {
    const next = nextSpreadPage(currentPageRef.current, twoPageRef.current);
    if (next !== null) goToPage(next);
  }, [goToPage]);

  const goPrev = useCallback(() => {
    const prev = prevSpreadPage(currentPageRef.current, twoPageRef.current);
    if (prev !== null) goToPage(prev);
  }, [goToPage]);

  // Zoom in on the active line (1.7×) while reciting with Zoom on; pull back when stopped. The camera
  // moves only when the reciter reaches a new line (never per word), waits out a page turn, and measures
  // the line in the book's own unzoomed units, so it can't chase its own movement and wobble.
  useLayoutEffect(() => {
    if (micStatus !== 'listening' || !zoomEnabled || reducedMotion || !sessionState.activeWord) {
      lastZoomLine.current = null;
      setZoomTransform((prev) => (prev.scale === 1 ? prev : { scale: 1, translateX: 0, translateY: 0 }));
      return;
    }
    const stageEl = stageRef.current;
    const cameraEl = cameraRef.current;
    if (!stageEl || !cameraEl || !pages.has(currentPage)) return;
    const { surah, ayah, word } = sessionState.activeWord;
    const wordEl = stageEl.querySelector<HTMLElement>(`[data-mushaf-word="${surah}:${ayah}:${word}"]`);
    const lineEl = wordEl?.closest<HTMLElement>('[data-word-line]');
    if (!lineEl || lineEl === lastZoomLine.current) return;

    const pageTurned = lastZoomPage.current !== currentPage;
    lastZoomPage.current = currentPage;
    const measure = () => {
      const parentEl = cameraEl.parentElement;
      if (!parentEl || !lineEl.isConnected) return;
      const camRect = cameraEl.getBoundingClientRect();
      const lineRect = lineEl.getBoundingClientRect();
      const matrix = new DOMMatrixReadOnly(getComputedStyle(cameraEl).transform);
      const liveScale = matrix.a || 1;
      if (camRect.width === 0 || lineRect.width === 0) return;
      const parentRect = parentEl.getBoundingClientRect();
      // The camera's untransformed box, from layout (transforms never change offsets).
      const book = {
        left: parentRect.left + cameraEl.offsetLeft,
        top: parentRect.top + cameraEl.offsetTop,
        width: cameraEl.offsetWidth,
        height: cameraEl.offsetHeight,
      };
      // The line in the same unzoomed space: its offset inside the live camera, divided by the live scale.
      const line = {
        left: book.left + (lineRect.left - camRect.left) / liveScale,
        top: book.top + (lineRect.top - camRect.top) / liveScale,
        width: lineRect.width / liveScale,
        height: lineRect.height / liveScale,
      };
      lastZoomLine.current = lineEl;
      setZoomTransform(
        computeLineZoomTransform(line, book, { width: window.innerWidth, height: window.innerHeight }, 1.7),
      );
    };
    if (!pageTurned) {
      measure();
      return;
    }
    const timer = window.setTimeout(measure, PAGE_TURN_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [micStatus, zoomEnabled, reducedMotion, sessionState.activeWord, currentPage, pages]);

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

    const snap = sessionStateRef.current;
    if (snap.recitedAyahs.size > 0) {
      const reviewKeys = [
        ...new Set([...snap.slipsByWord.values()].map((s) => `${s.location.surah}:${s.location.ayah}`)),
      ];
      if (reviewKeys.length > 0) {
        const bySurah = new Map<number, string[]>();
        for (const k of reviewKeys) {
          const s = Number(k.split(':')[0]);
          if (!s) continue;
          const list = bySurah.get(s) ?? [];
          list.push(k);
          bySurah.set(s, list);
        }
        let nextLog = readPracticeLog();
        for (const [surah, keys] of bySurah) {
          nextLog = recordPracticeRun(surah, false, undefined, undefined, keys);
        }
        setFrequentSlipKeys(new Set(frequentSlips(nextLog).keys()));
      }
      setEndSummaryText(formatMushafSessionSummary(snap.recitedAyahs.size, reviewKeys, copy));
    }
    setVoiceLevel(0);
    setMicStatus('idle');
  }, [copy]);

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
        const apiPage = Math.ceil(ayah / 50);
        const res = await fetchWithRetry(`/api/verses/${surah}/${apiPage}`);
        if (!res.ok) return;
        const vp = (await res.json()) as VersePage;
        const verse = vp.verses.find((v) => v.number === ayah);
        const targetPage = verse?.page ?? surahStartPages[surah];
        if (targetPage) {
          ayahPageCacheRef.current.set(key, targetPage);
          goToPage(targetPage);
        }
      } catch {
        const fallback = surahStartPages[surah];
        if (fallback) goToPage(fallback);
      }
    },
    [goToPage, surahStartPages],
  );

  const toggleMic = useCallback(async () => {
    if (micStatus === 'listening' || micStatus === 'loading') {
      await stopMic();
      return;
    }
    if (!isBrowserSupported()) {
      setErrorKind('unsupported');
      setMicStatus('error');
      return;
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setErrorKind('insecure-context');
      setMicStatus('error');
      return;
    }

    // First, while the tap is fresh: iOS asks for the microphone only now (D-125).
    const prepared = prepareMicrophone();
    setEndSummaryText(null);
    setErrorKind(null);
    setSessionState(initialReciteState());

    try {
      let tilawa = tilawaRef.current;
      if (!tilawa) {
        setMicStatus('loading');
        setLoadProgress(null);
        const controller = new AbortController();
        abortRef.current = controller;
        tilawa = await initTilawa({
          signal: controller.signal,
          onProgress: (p) => setLoadProgress(p),
        });
        tilawaRef.current = tilawa;
        abortRef.current = null;
      }

      const session = tilawa.startFreeRecitation();
      sessionRef.current = session;

      unsubRef.current = session.subscribe((event) => {
        setSessionState((prev) => reduceReciteEvent(prev, event));
        if (event.type === 'position' && event.state === 'locked') {
          const w = event.observed[0]?.word;
          if (w) void followAyahPage(w.surah, w.ayah);
        }
      });

      const mic = await tilawa.listen(session, {
        ...(prepared ? { prepared } : {}),
        onLevel: (db) => {
          const normalized = Math.max(0, Math.min(1, (db + 55) / 45));
          setVoiceLevel(normalized);
        },
      });
      micRef.current = mic;
      setMicStatus('listening');
    } catch (error) {
      prepared?.release();
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMicStatus('idle');
        return;
      }
      setErrorKind(classifyReciteError(error));
      setMicStatus('error');
    }
  }, [followAyahPage, micStatus, stopMic]);

  // Keyboard navigation: ArrowLeft advances forward (RTL), ArrowRight goes back, ? opens shortcuts, Escape closes popovers or stops mic.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (document.querySelector(MODAL_OPEN) || shortcutsOpen) return;

      if (e.key === '?') {
        if (!selectedAyah && !jumpOpen && !backdropOpen) {
          e.preventDefault();
          setShortcutsOpen(true);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        if (selectedAyah) {
          setSelectedAyah(null);
        } else if (jumpOpen) {
          setJumpOpen(false);
        } else if (micStatus === 'listening' || micStatus === 'loading') {
          void stopMic();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [backdropOpen, goNext, goPrev, jumpOpen, micStatus, selectedAyah, shortcutsOpen, stopMic]);

  const rightPayload = pages.get(spread.rightPage) ?? null;
  const leftPayload = spread.leftPage !== null ? (pages.get(spread.leftPage) ?? null) : null;

  const activeSurahMeta = useMemo(() => {
    const num = rightPayload?.surahs[0] ?? leftPayload?.surahs[0];
    return num ? (surahByNumber.get(num) ?? null) : null;
  }, [leftPayload, rightPayload, surahByNumber]);

  // Every surah on the open spread, right page first (the reading order), for the side pane.
  const spreadSurahs = useMemo(() => {
    const numbers = [...(rightPayload?.surahs ?? []), ...(leftPayload?.surahs ?? [])];
    return [...new Set(numbers)].flatMap((n) => {
      const meta = surahByNumber.get(n);
      return meta ? [meta] : [];
    });
  }, [leftPayload, rightPayload, surahByNumber]);
  // "Read the story" plays the surah's Moment over the book (D-124), loaded on demand; if it can't
  // load, the story opens on the surah's page instead.
  const [story, setStory] = useState<{ data: MomentData; highlight: Verse | null } | null>(null);
  const [storyLoading, setStoryLoading] = useState<number | null>(null);
  const openStory = async (n: number) => {
    if (storyLoading !== null) return;
    setStoryLoading(n);
    try {
      const res = await fetchWithRetry(`/api/recite/story/${n}`);
      if (!res.ok) throw new Error(`story ${res.status}`);
      setStory((await res.json()) as { data: MomentData; highlight: Verse | null });
    } catch {
      window.location.assign(`/quran/${n}#story`);
    } finally {
      setStoryLoading(null);
    }
  };

  // The pane opens one surah: the one picked, else the one being recited, else the spread's first.
  const [panePick, setPanePick] = useState<number | null>(null);
  const paneSurah =
    spreadSurahs.find((m) => m.number === panePick) ??
    spreadSurahs.find((m) => m.number === sessionState.activeWord?.surah) ??
    spreadSurahs[0] ??
    null;
  const whereOf = (meta: { place: string; year: string | null }) => {
    const place =
      meta.place === 'madinah' ? (copy.placeMadinah ?? 'Madinah') : (copy.placeMakkah ?? 'Makkah');
    return meta.year ? `${place}, ${meta.year}` : place;
  };

  const activeJuz: number | null = rightPayload?.juz ?? leftPayload?.juz ?? null;
  const placeLabel =
    activeSurahMeta?.place === 'madinah' ? (copy.placeMadinah ?? 'Madinah') : (copy.placeMakkah ?? 'Makkah');
  const whereLabel = activeSurahMeta?.year ? `${placeLabel}, ${activeSurahMeta.year}` : placeLabel;

  const spreadLabel =
    twoPage && spread.leftPage !== null
      ? activeJuz !== null
        ? fill(copy.mushafSpreadMeta ?? 'Pages {right}–{left} · Juz {juz}', {
            right: spread.rightPage,
            left: spread.leftPage,
            juz: activeJuz,
          })
        : fill(copy.mushafSpreadMetaNoJuz ?? 'Pages {right}–{left}', {
            right: spread.rightPage,
            left: spread.leftPage,
          })
      : activeJuz !== null
        ? fill(copy.mushafPageMeta ?? 'Page {page} · Juz {juz}', {
            page: spread.rightPage,
            juz: activeJuz,
          })
        : fill(copy.mushafPageMetaNoJuz ?? 'Page {page}', {
            page: spread.rightPage,
          });

  const handleBookmarkSelected = async () => {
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

  const sizeLabel = modelTier === 'lite' ? (copy.sizeLite ?? '25 MB') : (copy.sizeFull ?? '68 MB');
  const stacks = computePageStackThickness(currentPage);
  const listeningWord = sessionState.activeWord;
  const listeningSurah = listeningWord ? surahByNumber.get(listeningWord.surah) : null;
  const bookTotalW = twoPage ? bookDims.pageW * 2 : bookDims.pageW;

  const cameraStyle: CSSProperties =
    zoomTransform.scale > 1
      ? {
          transform: `translate3d(${zoomTransform.translateX}px, ${zoomTransform.translateY}px, 0) scale(${zoomTransform.scale})`,
        }
      : { transform: 'translate3d(0, 0, 0) scale(1)' };

  return (
    <div className={styles.page}>
      <h1 className={styles.srOnly}>{copy.mushafMetaTitle ?? 'Mushaf'}</h1>
      <ReciteBackdrop image={backdropImage} variant="center" />

      {/* Shared SVG ornament definitions referenced by every mushaf page via <use> and url(#…). */}
      <svg className={styles.svgDefs} aria-hidden="true" focusable="false">
        <defs>
          {/* Ornamental frame band: small navy eight-pointed stars alternating with gold dots. */}
          <pattern id="mushaf-band-pattern" width="12" height="12" patternUnits="userSpaceOnUse">
            <path
              d="M4.5 1.4 5.3 3.2 7.1 2.4 6.3 4.2 8.1 5 6.3 5.8 7.1 7.6 5.3 6.8 4.5 8.6 3.7 6.8 1.9 7.6 2.7 5.8 0.9 5 2.7 4.2 1.9 2.4 3.7 3.2Z"
              fill="var(--mushaf-line)"
              fillOpacity="0.72"
            />
            <circle cx="4.5" cy="5" r="0.9" fill="var(--mushaf-ornament-gold)" />
            <circle cx="10.2" cy="10.2" r="1.25" fill="var(--mushaf-ornament-gold-deep)" />
            <circle cx="10.2" cy="2.2" r="0.85" fill="var(--mushaf-ornament-gold)" />
          </pattern>

          {/* Surah header band lattice: fine diagonal navy crosshatch at low opacity. */}
          <pattern id="mushaf-cartouche-lattice" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M0 0 8 8M8 0 0 8" stroke="var(--mushaf-line-soft)" strokeWidth="0.65" fill="none" />
            <circle cx="4" cy="4" r="0.7" fill="var(--mushaf-ornament-gold)" fillOpacity="0.6" />
          </pattern>

          {/* Round corner & cartouche-end star medallion: ivory disc, navy ring & star, gold centre. */}
          <symbol id="mushaf-corner-medallion" viewBox="0 0 24 24">
            <circle
              cx="12"
              cy="12"
              r="10.8"
              fill="var(--mushaf-paper)"
              stroke="var(--mushaf-line)"
              strokeWidth="1.2"
            />
            <circle
              cx="12"
              cy="12"
              r="8.4"
              fill="var(--mushaf-gold-tint)"
              stroke="var(--mushaf-ornament-gold-deep)"
              strokeWidth="0.6"
            />
            <path
              d="M12 4.2 13.9 7.7 17.5 6.5 16.3 10.1 19.8 12 16.3 13.9 17.5 17.5 13.9 16.3 12 19.8 10.1 16.3 6.5 17.5 7.7 13.9 4.2 12 7.7 10.1 6.5 6.5 10.1 7.7Z"
              fill="var(--mushaf-line)"
            />
            <circle cx="12" cy="12" r="2.2" fill="var(--mushaf-ornament-gold)" />
          </symbol>

          {/* Scalloped page-number medallion: navy ring with pale gold fill tint. */}
          <symbol id="mushaf-page-medallion" viewBox="0 0 40 40">
            <path
              d="M20 2.5 23.4 6.2 28.5 5.4 29.8 10.3 34.6 12.2 33.4 17.2 37.2 20 33.4 22.8 34.6 27.8 29.8 29.7 28.5 34.6 23.4 33.8 20 37.5 16.6 33.8 11.5 34.6 10.2 29.7 5.4 27.8 6.6 22.8 2.8 20 6.6 17.2 5.4 12.2 10.2 10.3 11.5 5.4 16.6 6.2Z"
              fill="var(--mushaf-gold-tint)"
              stroke="var(--mushaf-line)"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </symbol>

          {/* Opening spread (pages 1 & 2) pointed mihrab arch with dotted navy inner line. */}
          <symbol id="mushaf-mihrab-arch" viewBox="0 0 300 420" preserveAspectRatio="none">
            <path
              d="M8 410 L8 118 C8 68 74 40 150 12 C226 40 292 68 292 118 L292 410 Z"
              fill="none"
              stroke="var(--mushaf-line)"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M16 402 L16 122 C16 76 79 49 150 22 C221 49 284 76 284 122 L284 402 Z"
              fill="none"
              stroke="var(--mushaf-line)"
              strokeOpacity="0.65"
              strokeWidth="1.1"
              strokeDasharray="2 4"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx="150" cy="12" r="3.5" fill="var(--mushaf-ornament-gold)" />
          </symbol>

          {/* Row of 7 alternating gold and navy stars/dots beneath the opening spread arch. */}
          <symbol id="mushaf-opening-dots" viewBox="0 0 140 14">
            <circle cx="16" cy="7" r="2.2" fill="var(--mushaf-ornament-gold-deep)" />
            <circle cx="34" cy="7" r="2.6" fill="var(--mushaf-line)" />
            <circle cx="52" cy="7" r="2.4" fill="var(--mushaf-ornament-gold)" />
            <path
              d="M70 1.8 71.5 5 74.8 4 73.2 7 74.8 10 71.5 9 70 12.2 68.5 9 65.2 10 66.8 7 65.2 4 68.5 5Z"
              fill="var(--mushaf-line)"
            />
            <circle cx="70" cy="7" r="1.3" fill="var(--mushaf-ornament-gold)" />
            <circle cx="88" cy="7" r="2.4" fill="var(--mushaf-ornament-gold)" />
            <circle cx="106" cy="7" r="2.6" fill="var(--mushaf-line)" />
            <circle cx="124" cy="7" r="2.2" fill="var(--mushaf-ornament-gold-deep)" />
          </symbol>
        </defs>
      </svg>

      <div className={styles.stage}>
        {/* Slim veiled pill above the book: surah context from content/surahs. */}
        <div className={styles.topRow}>
          {micStatus === 'listening' ? (
            <div className={styles.liveStatus} role="status" aria-live="polite">
              <span className={styles.voiceBars} aria-hidden="true">
                <span
                  className={styles.voiceBar}
                  style={{ transform: `scaleY(${0.35 + voiceLevel * 0.65})` }}
                />
                <span
                  className={styles.voiceBar}
                  style={{ transform: `scaleY(${0.5 + voiceLevel * 0.5})` }}
                />
                <span
                  className={styles.voiceBar}
                  style={{ transform: `scaleY(${0.3 + voiceLevel * 0.7})` }}
                />
              </span>
              <span className={styles.liveLabel}>
                {listeningSurah && listeningWord
                  ? `${listeningSurah.name} ${listeningWord.surah}:${listeningWord.ayah}`
                  : copy.listeningPrompt}
              </span>
            </div>
          ) : activeSurahMeta ? (
            <button
              type="button"
              className={`${styles.contextPill} ${styles.narrowOnly}`}
              aria-busy={storyLoading === activeSurahMeta.number || undefined}
              onClick={() => void openStory(activeSurahMeta.number)}
            >
              <span>
                {fill(copy.mushafContextPill ?? '{surah} · {where} · Read its story', {
                  surah: activeSurahMeta.name,
                  where: whereLabel,
                })}
              </span>
              <Icon name="arrow" size={14} />
            </button>
          ) : (
            <div className={styles.contextPlaceholder} aria-hidden="true" />
          )}
        </div>

        {/* Wide screens: the surahs on these pages, each with its era and story, beside the book. */}
        {spreadSurahs.length > 0 && paneSurah ? (
          <aside
            className={styles.storyPane}
            aria-label={copy.mushafPaneAria}
            data-hidden={zoomTransform.scale > 1 || undefined}
            inert={zoomTransform.scale > 1 || undefined}
          >
            <p className={styles.paneKicker}>{copy.mushafPaneTitle}</p>
            <article className={styles.paneCard}>
              <div className={styles.paneArt}>
                {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
                <img
                  src={paneSurah.image.src}
                  alt=""
                  width={paneSurah.image.width}
                  height={paneSurah.image.height}
                  className={styles.paneImage}
                  style={paneSurah.image.focal ? { objectPosition: paneSurah.image.focal } : undefined}
                  loading="lazy"
                  decoding="async"
                />
                <span lang="ar" dir="rtl" className={styles.paneArtName}>
                  {paneSurah.nameArabic}
                </span>
              </div>
              <div className={styles.paneBody}>
                <h2 className={styles.paneTitle}>{paneSurah.name}</h2>
                <p className={styles.paneMeta}>
                  {fill(copy.mushafPaneMeta ?? '{where} · revealed {ordinal}', {
                    where: whereOf(paneSurah),
                    ordinal: paneSurah.ordinal,
                  })}
                </p>
                {paneSurah.line ? <p className={styles.paneLine}>{paneSurah.line}</p> : null}
                <button
                  type="button"
                  className={styles.paneStory}
                  aria-busy={storyLoading === paneSurah.number || undefined}
                  onClick={() => void openStory(paneSurah.number)}
                >
                  {copy.mushafPaneStory}
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            </article>
            {spreadSurahs.length > 1 ? (
              <ul className={styles.paneList}>
                {spreadSurahs.map((meta) => (
                  <li key={meta.number}>
                    <button
                      type="button"
                      className={styles.paneItem}
                      aria-current={meta.number === paneSurah.number || undefined}
                      onClick={() => setPanePick(meta.number)}
                    >
                      <span className={styles.paneText}>
                        <span className={styles.paneName}>{meta.name}</span>
                        <span className={styles.paneItemMeta}>{whereOf(meta)}</span>
                      </span>
                      <span lang="ar" dir="rtl" className={styles.paneArabic}>
                        {meta.nameArabic}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </aside>
        ) : null}

        {/* Physical book with navy hardcover edge, proportional page stacks, spine shadow, and gold silk ribbon. */}
        <div className={styles.bookArea}>
          {micStatus === 'loading' ? (
            <div className={styles.loadingVeil} role="status">
              <div className={styles.loadingCard}>
                <p className={styles.loadingTitle}>
                  {loadProgress?.fromCache
                    ? copy.loadingCached
                    : fill(copy.loadingTitle ?? '', { size: sizeLabel })}
                </p>
                <div className={styles.loadingTrack} aria-hidden="true">
                  <span
                    className={styles.loadingFill}
                    style={{
                      transform: `scaleX(${Math.max(0.04, Math.min(1, loadProgress?.fraction ?? 0.04))})`,
                    }}
                  />
                </div>
                <button type="button" className={styles.stripAction} onClick={() => void stopMic()}>
                  {copy.loadingCancel}
                </button>
              </div>
              {!loadProgress?.fromCache && data.waitItems.length > 0 ? (
                <WaitReel items={data.waitItems} copy={data.waitCopy} />
              ) : null}
            </div>
          ) : null}
          <div
            ref={cameraRef}
            className={styles.camera}
            style={cameraStyle}
            data-zoomed={zoomTransform.scale > 1 || undefined}
            data-loading={micStatus === 'loading' || undefined}
          >
            <div
              ref={stageRef}
              className={styles.hardcover}
              data-fading={fadingJump || undefined}
              style={{ width: `${bookTotalW + stacks.leftPx + stacks.rightPx + 4}px` }}
            >
              <div
                className={styles.pageStackLeft}
                style={{ width: `${stacks.leftPx}px` }}
                aria-hidden="true"
              />

              <div
                className={styles.bookInner}
                style={{ width: `${bookTotalW}px`, height: `${bookDims.pageH}px` }}
              >
                {reducedMotion ? (
                  <div className={styles.spreadStatic} data-two-page={twoPage || undefined}>
                    {twoPage && spread.leftPage !== null ? (
                      <MushafPageSheet
                        pageNumber={spread.leftPage}
                        side="left"
                        data={leftPayload}
                        loading={loadingPages.has(spread.leftPage)}
                        error={errorPages.has(spread.leftPage)}
                        surahByNumber={surahByNumber}
                        bismillahText={bismillahText}
                        hideWords={hideWords}
                        activeWord={sessionState.activeWord}
                        clearedWords={sessionState.clearedWords}
                        recitedRuns={sessionState.recitedRuns}
                        slipsByWord={sessionState.slipsByWord}
                        marginSlipKeys={showSlips ? frequentSlipKeys : undefined}
                        copy={copy}
                        onSelectAyah={(key, surah, ayah) => setSelectedAyah({ key, surah, ayah })}
                        onRetry={(p) => void fetchPage(p, true)}
                        onEdgeTurn={goNext}
                        edgeTurnLabel={copy.mushafNextPageAria}
                      />
                    ) : null}

                    <MushafPageSheet
                      pageNumber={spread.rightPage}
                      side={twoPage ? 'right' : 'single'}
                      data={rightPayload}
                      loading={loadingPages.has(spread.rightPage)}
                      error={errorPages.has(spread.rightPage)}
                      surahByNumber={surahByNumber}
                      bismillahText={bismillahText}
                      hideWords={hideWords}
                      activeWord={sessionState.activeWord}
                      clearedWords={sessionState.clearedWords}
                      recitedRuns={sessionState.recitedRuns}
                      slipsByWord={sessionState.slipsByWord}
                      marginSlipKeys={showSlips ? frequentSlipKeys : undefined}
                      copy={copy}
                      onSelectAyah={(key, surah, ayah) => setSelectedAyah({ key, surah, ayah })}
                      onRetry={(p) => void fetchPage(p, true)}
                      onEdgeTurn={twoPage ? goPrev : goNext}
                      edgeTurnLabel={twoPage ? copy.mushafPrevPageAria : copy.mushafNextPageAria}
                    />
                  </div>
                ) : (
                  <>
                    <div ref={flipMountRef} className={styles.flipMount} />
                    {mushafWindow.pages.map((p) => {
                      const slotEl = flipSlots.get(p);
                      if (!slotEl) return null;
                      return createPortal(
                        <MushafPageSheet
                          key={p}
                          pageNumber={p}
                          side={twoPage ? (p % 2 === 1 ? 'right' : 'left') : 'single'}
                          data={pages.get(p) ?? null}
                          loading={loadingPages.has(p)}
                          error={errorPages.has(p)}
                          surahByNumber={surahByNumber}
                          bismillahText={bismillahText}
                          hideWords={hideWords}
                          activeWord={sessionState.activeWord}
                          clearedWords={sessionState.clearedWords}
                          recitedRuns={sessionState.recitedRuns}
                          slipsByWord={sessionState.slipsByWord}
                          marginSlipKeys={showSlips ? frequentSlipKeys : undefined}
                          copy={copy}
                          onSelectAyah={(key, surah, ayah) => setSelectedAyah({ key, surah, ayah })}
                          onRetry={(pageNum) => void fetchPage(pageNum, true)}
                        />,
                        slotEl,
                        `mushaf-slot-${p}`,
                      );
                    })}
                  </>
                )}

                {twoPage ? <div className={styles.spineShadow} aria-hidden="true" /> : null}
              </div>

              <div
                className={styles.pageStackRight}
                style={{ width: `${stacks.rightPx}px` }}
                aria-hidden="true"
              />

              {/* Gold silk bookmark ribbon hanging from the bottom of the spine. */}
              <div
                className={styles.ribbon}
                title={fill(copy.mushafRibbonAria ?? 'Bookmark ribbon: page {n}', { n: currentPage })}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Ambient bottom capsule: ‹ › · Page X · Juz Y · Jump · Mic · Zoom · Hide words. */}
        <div className={styles.capsuleWrap}>
          {/* Strips float above the toolbar so they never push it. */}
          <div className={styles.stripDock}>
            {micStatus === 'error' ? (
              <div className={styles.statusStrip} role="alert">
                <span>
                  {errorKind === 'mic-denied'
                    ? copy.errorMicDeniedBody
                    : errorKind === 'mic-unavailable'
                      ? copy.errorMicUnavailableBody
                      : errorKind === 'insecure-context'
                        ? copy.errorInsecureBody
                        : copy.errorDownloadBody}
                </span>
                <button type="button" className={styles.stripAction} onClick={() => setMicStatus('idle')}>
                  {copy.errorDismiss}
                </button>
              </div>
            ) : null}

            {endSummaryText && micStatus === 'idle' ? (
              <div className={styles.statusStrip} role="status">
                <span>{endSummaryText}</span>
                <button type="button" className={styles.stripAction} onClick={() => setEndSummaryText(null)}>
                  {copy.summaryDone}
                </button>
              </div>
            ) : null}
          </div>
          <div className={styles.capsule} role="toolbar" aria-label={copy.mushafMetaTitle}>
            {/* Two equal sides around the mic, so the mic sits under the book's spine. */}
            <div className={styles.capSide} data-side="start">
              <Link href="/recite" className={styles.capBtn} aria-label={copy.mushafBackToReciteAria}>
                <Icon name="left" size={15} />
                <span className={styles.capLabel}>{copy.mushafBackToRecite}</span>
              </Link>
              <span className={styles.capDivider} aria-hidden="true" />
              <button
                type="button"
                className={styles.iconBtn}
                aria-label={copy.mushafNextPageAria}
                disabled={nextSpreadPage(currentPage, twoPage) === null}
                onClick={goNext}
              >
                <Icon name="left" size={18} />
              </button>

              <button
                type="button"
                className={styles.metaBtn}
                aria-label={spreadLabel}
                aria-expanded={jumpOpen}
                onClick={() => {
                  setSelectedAyah(null);
                  setJumpOpen((v) => !v);
                }}
              >
                <span className={styles.metaFull}>{spreadLabel}</span>
                {/* Phones: just the page, so the bar fits; the full label is the button's name. */}
                <span className={styles.metaShort} aria-hidden="true">
                  {spread.rightPage}
                </span>
              </button>

              <button
                type="button"
                className={styles.iconBtn}
                aria-label={copy.mushafPrevPageAria}
                disabled={prevSpreadPage(currentPage, twoPage) === null}
                onClick={goPrev}
              >
                <Icon name="right" size={18} />
              </button>
            </div>

            <button
              type="button"
              className={styles.micCapBtn}
              data-live={micStatus === 'listening' || undefined}
              aria-pressed={micStatus === 'listening'}
              aria-label={micStatus === 'listening' ? copy.mushafMicStopAria : copy.mushafMicStartAria}
              onClick={() => void toggleMic()}
            >
              <Icon name="mic" size={24} />
            </button>

            <div className={styles.capSide} data-side="end">
              <button
                type="button"
                className={styles.capBtn}
                aria-pressed={zoomEnabled}
                aria-label={copy.mushafZoomAria ?? 'Toggle zoom on active line'}
                onClick={() => setZoomEnabled((v) => !v)}
              >
                <Icon name="search" size={15} />
                <span className={styles.capLabel}>
                  {zoomEnabled ? copy.mushafZoomOn : copy.mushafZoomOff}
                </span>
              </button>

              <button
                type="button"
                className={styles.capBtn}
                aria-expanded={backdropOpen}
                aria-label={copy.mushafBackdropAria}
                onClick={() => setBackdropOpen((v) => !v)}
              >
                <Icon name="sliders" size={15} />
                <span className={styles.capLabel}>{copy.mushafBackdrop}</span>
              </button>

              <button
                type="button"
                className={styles.capBtn}
                aria-pressed={hideWords}
                aria-label={hideWords ? copy.mushafShowWords : copy.mushafHideWords}
                onClick={() => setHideWords((v) => !v)}
              >
                <Icon name={hideWords ? 'eye' : 'eyeOff'} size={16} />
                <span className={styles.capLabel}>
                  {hideWords ? copy.mushafShowWords : copy.mushafHideWords}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {story ? (
        <Moment
          data={story.data}
          t={{ surah: data.storyCopy }}
          highlight={story.highlight}
          onClose={() => setStory(null)}
        />
      ) : null}

      {/* Background picker: the offered paintings and Plain. */}
      {backdropOpen ? (
        <div className={styles.popoverBackdrop} onClick={() => setBackdropOpen(false)} aria-hidden="true" />
      ) : null}
      {backdropOpen ? (
        <div className={styles.jumpPopover} role="dialog" aria-label={copy.mushafBackdrop}>
          <div className={styles.popHead}>
            <span className={styles.popTitle}>{copy.mushafBackdrop}</span>
          </div>
          <div className={styles.swatches} role="radiogroup" aria-label={copy.mushafBackdrop}>
            {[
              ...backdrops.map((b) => ({ id: b.id, label: b.label, src: b.image.src })),
              { id: PLAIN_BACKDROP, label: copy.backdropPlain ?? '', src: null },
            ].map((option) => {
              const current = (backdropId ?? backdrops[0]?.id) === option.id;
              return (
                // biome-ignore lint/a11y/useSemanticElements: a row of picture swatches, each one choice.
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={current}
                  className={styles.swatch}
                  onClick={() => chooseBackdrop(option.id)}
                >
                  <span
                    className={styles.swatchArt}
                    data-plain={option.src ? undefined : true}
                    style={option.src ? { backgroundImage: `url(${option.src})` } : undefined}
                    aria-hidden="true"
                  />
                  <span className={styles.swatchLabel}>{option.label}</span>
                </button>
              );
            })}
          </div>
          <div className={styles.slipToggleRow}>
            <button
              type="button"
              role="switch"
              aria-checked={showSlips}
              className={styles.slipToggleBtn}
              onClick={() => setShowSlips((v) => !v)}
            >
              <span>{copy.mushafShowSlips}</span>
              <span className={styles.slipSwitchTrack} data-on={showSlips || undefined} aria-hidden="true">
                <span className={styles.slipSwitchThumb} />
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Jump popover: Surah, Juz, or Page 1–604. */}
      {jumpOpen ? (
        <div className={styles.popoverBackdrop} onClick={() => setJumpOpen(false)} aria-hidden="true" />
      ) : null}
      {jumpOpen ? (
        <div className={styles.jumpPopover} role="dialog" aria-label={copy.mushafJumpTitle}>
          <div className={styles.popHead}>
            <span className={styles.popTitle}>{copy.mushafJumpTitle}</span>
            <button
              type="button"
              className={styles.popClose}
              aria-label={copy.pickerCloseAria}
              onClick={() => setJumpOpen(false)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <form
            className={styles.jumpForm}
            onSubmit={(e) => {
              e.preventDefault();
              goToPage(Number(jumpPageInput) || 1);
            }}
          >
            <label className={styles.jumpField}>
              <span>{copy.mushafJumpPage}</span>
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

            <label className={styles.jumpField}>
              <span>{copy.mushafJumpJuz}</span>
              <select
                className={styles.jumpSelect}
                value={activeJuz ?? 1}
                onChange={(e) => {
                  const j = Number(e.target.value);
                  const target = juzStartPages[j - 1];
                  if (target) goToPage(target);
                }}
              >
                {juzStartPages.map((startP, idx) => (
                  <option key={startP} value={idx + 1}>
                    Juz {idx + 1} · p. {startP}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.jumpField}>
              <span>{copy.mushafJumpSurah}</span>
              <select
                className={styles.jumpSelect}
                value={activeSurahMeta?.number ?? 1}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  const target = surahStartPages[s];
                  if (target) goToPage(target);
                }}
              >
                {surahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name} ({s.nameArabic})
                  </option>
                ))}
              </select>
            </label>
          </form>
        </div>
      ) : null}

      {/* Verse-end marker action popover. */}
      {selectedAyah ? (
        <div className={styles.popoverBackdrop} onClick={() => setSelectedAyah(null)} aria-hidden="true" />
      ) : null}
      {selectedAyah ? (
        <div
          className={styles.ayahPopover}
          role="dialog"
          aria-label={fill(copy.mushafAyahActionsAria ?? '', { key: selectedAyah.key })}
        >
          <div className={styles.popHead}>
            <span className={styles.popTitle}>
              {surahByNumber.get(selectedAyah.surah)?.name} {selectedAyah.key}
            </span>
            <button
              type="button"
              className={styles.popClose}
              aria-label={copy.pickerCloseAria}
              onClick={() => setSelectedAyah(null)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className={styles.ayahActions}>
            <Link
              href={`/quran/${selectedAyah.surah}#ayah-${selectedAyah.ayah}`}
              className={styles.ayahAction}
            >
              <Icon name="quran" size={16} />
              <span>{copy.mushafActionReader}</span>
            </Link>
            <Link
              href={`/quran/${selectedAyah.surah}#tafsir-${selectedAyah.ayah}`}
              className={styles.ayahAction}
            >
              <Icon name="tafsir" size={16} />
              <span>{copy.mushafActionTafsir}</span>
            </Link>
            <button type="button" className={styles.ayahAction} onClick={() => void handleBookmarkSelected()}>
              <Icon name="bookmark" size={16} filled={bookmarks.has(selectedAyah.key)} />
              <span>
                {bookmarks.has(selectedAyah.key) ? copy.mushafActionBookmarked : copy.mushafActionBookmark}
              </span>
            </button>
            <button
              type="button"
              className={styles.ayahAction}
              aria-busy={storyLoading === selectedAyah.surah || undefined}
              onClick={() => {
                const n = selectedAyah.surah;
                setSelectedAyah(null);
                void openStory(n);
              }}
            >
              <Icon name="story" size={16} />
              <span>{copy.mushafActionStory}</span>
            </button>
          </div>
        </div>
      ) : null}

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} data={shortcuts} />

      <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
