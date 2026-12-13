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
import { errorText } from '@/lib/recite/error-text';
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
import { useListener, useRecitationSession } from '@/lib/recite/use-recitation-session';
import { fill } from '@/lib/text/template';
import { MODAL_OPEN } from '@/lib/ui/modal';
import { useFocusedScreen } from '@/lib/ui/use-focused-screen';
import { DownloadNotice, useLoadLabel } from './ListenerOrb';
import styles from './MushafClient.module.css';
import { MushafOrnaments } from './MushafOrnaments';
import { MushafPageSheet } from './MushafPageSheet';
import { MushafToolbar } from './MushafToolbar';
import { ReciteBackdrop } from './ReciteBackdrop';
import { WaitReel } from './WaitReel';

const FLIP_MS = 620;
/** How long the camera waits after a page turn before framing the new line. */
const PAGE_TURN_SETTLE_MS = FLIP_MS + 80;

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
  // One page in whole pixels, as StPageFlip needs; null until the stylesheet's size has been read.
  const [bookDims, setBookDims] = useState<{ pageW: number; pageH: number } | null>(null);
  const sizerRef = useRef<HTMLDivElement>(null);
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
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [sessionState, setSessionState] = useState<ReciteSessionState>(() => initialReciteState());
  const [endSummaryText, setEndSummaryText] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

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
  // Events can arrive faster than renders, and the last ones as the session ends: the ref is the truth.
  const sessionStateRef = useRef(sessionState);
  const onEvent = (event: EngineEvent, take: number) => {
    sessionStateRef.current = reduceReciteEvent(sessionStateRef.current, event, take);
    setSessionState(sessionStateRef.current);
    if (event.type === 'position' && event.state === 'locked') {
      const w = event.observed[0]?.word;
      if (w) void followAyahPage(w.surah, w.ayah);
    }
  };
  const {
    recitation,
    phase: micStatus,
    error: errorKind,
  } = useRecitationSession({ onEvent, onLevel: setVoiceLevel });
  const live = micStatus === 'listening' || micStatus === 'paused';
  const { view: loadView, saved } = useListener();
  const loadLabel = useLoadLabel(copy);
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;
  const twoPageRef = useRef(twoPage);
  twoPageRef.current = twoPage;

  // Keep the screen awake while the mushaf is open (and listening); releases on hide or exit (D-133).
  useWakeLock(true);
  // Phones: the site's nav and tab bar go away, as in the surah reader.
  useFocusedScreen();

  // Restore last visited page when no `?page=N` query param was given.
  useEffect(() => {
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

  // The stylesheet sizes the book (--mushaf-page-w), so its room is held before any script runs; this
  // reads the result, with the two-page and reduced-motion choices, before the first paint.
  useLayoutEffect(() => {
    const mqWide = window.matchMedia('(min-width: 1100px)');
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => {
      setTwoPage(mqWide.matches);
      setReducedMotion(mqReduced.matches);
      const size = sizerRef.current?.getBoundingClientRect();
      if (!size || size.width === 0) return;
      const pageW = Math.floor(size.width);
      const pageH = Math.floor(size.height);
      setBookDims((was) => (was?.pageW === pageW && was.pageH === pageH ? was : { pageW, pageH }));
    };
    read();
    mqWide.addEventListener('change', read);
    mqReduced.addEventListener('change', read);
    window.addEventListener('resize', read);
    return () => {
      mqWide.removeEventListener('change', read);
      mqReduced.removeEventListener('change', read);
      window.removeEventListener('resize', read);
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
    if (reducedMotion || !bookDims) {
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
  }, [bookDims, reducedMotion, twoPage, mushafWindow, copy.mushafPageTurnAnnounce]);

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
    await recitation.stop();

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
  }, [copy, recitation]);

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

  const startMic = () => {
    // First, while the tap is fresh: iOS asks for the microphone only now (D-125).
    const started = recitation.start((tilawa) => tilawa.startFreeRecitation());
    setEndSummaryText(null);
    sessionStateRef.current = initialReciteState();
    setSessionState(sessionStateRef.current);
    void started;
  };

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
        } else if (live || micStatus === 'loading') {
          void stopMic();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [backdropOpen, goNext, goPrev, jumpOpen, live, micStatus, selectedAyah, shortcutsOpen, stopMic]);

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

  const practiseHref = `/recite/practise?page=${spread.rightPage}`;
  const stacks = computePageStackThickness(currentPage);
  const listeningWord = sessionState.activeWord;
  const listeningSurah = listeningWord ? surahByNumber.get(listeningWord.surah) : null;
  const bookW = bookDims ? `${twoPage ? bookDims.pageW * 2 : bookDims.pageW}px` : 'var(--mushaf-book-w)';

  const cameraStyle: CSSProperties =
    zoomTransform.scale > 1
      ? {
          transform: `translate3d(${zoomTransform.translateX}px, ${zoomTransform.translateY}px, 0) scale(${zoomTransform.scale})`,
        }
      : { transform: 'translate3d(0, 0, 0) scale(1)' };

  return (
    <div className={styles.page}>
      <h1 className={styles.srOnly}>{copy.mushafMetaTitle ?? 'Mushaf'}</h1>
      <ReciteBackdrop image={backdropImage} />

      <MushafOrnaments />

      <div className={styles.stage}>
        {/* Slim veiled pill above the book: surah context from content/surahs. */}
        <div className={styles.topRow}>
          {live ? (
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
                  : micStatus === 'paused'
                    ? copy.pausedTitle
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
          {micStatus === 'idle' && saved === false ? (
            <DownloadNotice copy={copy} className={`${styles.notice} ${styles.notPhone}`} />
          ) : null}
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
          <div ref={sizerRef} className={styles.sizer} aria-hidden="true" />
          {micStatus === 'loading' ? (
            <div className={styles.loadingVeil} role="status">
              <div className={styles.loadingCard}>
                <p className={styles.loadingTitle}>{loadLabel}</p>
                <div className={styles.loadingTrack} aria-hidden="true">
                  <span
                    className={styles.loadingFill}
                    style={{ transform: `scaleX(${loadView.kind === 'download' ? loadView.fraction : 1})` }}
                  />
                </div>
                <button type="button" className={styles.stripAction} onClick={() => void stopMic()}>
                  {copy.loadingCancel}
                </button>
              </div>
              {loadView.kind === 'download' && data.waitItems.length > 0 ? (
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
              style={{ width: `calc(${bookW} + ${stacks.leftPx + stacks.rightPx + 4}px)` }}
            >
              <div
                className={styles.pageStackLeft}
                style={{ width: `${stacks.leftPx}px` }}
                aria-hidden="true"
              />

              <div
                className={styles.bookInner}
                style={bookDims ? { width: bookW, height: `${bookDims.pageH}px` } : undefined}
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

        <MushafToolbar
          copy={copy}
          phase={micStatus}
          page={spread.rightPage}
          pageLabel={spreadLabel}
          jumpOpen={jumpOpen}
          canGoNext={nextSpreadPage(currentPage, twoPage) !== null}
          canGoPrev={prevSpreadPage(currentPage, twoPage) !== null}
          zoom={zoomEnabled}
          sceneOpen={backdropOpen}
          hideWords={hideWords}
          practiseHref={practiseHref}
          onNext={goNext}
          onPrev={goPrev}
          onJump={() => {
            setSelectedAyah(null);
            setJumpOpen((v) => !v);
          }}
          onZoom={() => setZoomEnabled((v) => !v)}
          onScene={() => setBackdropOpen((v) => !v)}
          onHideWords={() => setHideWords((v) => !v)}
          onStart={startMic}
          onPause={() => recitation.pause()}
          onContinue={() => void recitation.resume()}
          onStop={() => void stopMic()}
        >
          {micStatus === 'error' ? (
            <div className={styles.statusStrip} role="alert">
              <span>{errorText(errorKind ?? 'download-failed', copy).body}</span>
              {errorText(errorKind ?? 'download-failed', copy).retryable ? (
                <button type="button" className={styles.stripAction} onClick={startMic}>
                  {copy.errorRetry}
                </button>
              ) : null}
              <button type="button" className={styles.stripAction} onClick={() => recitation.abandon()}>
                {copy.errorDismiss}
              </button>
            </div>
          ) : null}

          {micStatus === 'paused' ? (
            <div className={styles.statusStrip} role={errorKind ? 'alert' : 'status'}>
              <span>
                <strong className={styles.stripTitle}>{copy.pausedTitle}</strong>{' '}
                {errorKind ? errorText(errorKind, copy).body : copy.pausedBody}
              </span>
            </div>
          ) : null}

          {micStatus === 'idle' && saved === false && !endSummaryText ? (
            <DownloadNotice copy={copy} className={`${styles.notice} ${styles.phoneOnly}`} />
          ) : null}

          {endSummaryText && micStatus === 'idle' ? (
            <div className={styles.statusStrip} role="status">
              <span>{endSummaryText}</span>
              <button type="button" className={styles.stripAction} onClick={() => setEndSummaryText(null)}>
                {copy.summaryDone}
              </button>
            </div>
          ) : null}
        </MushafToolbar>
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
          <Link href={practiseHref} className={styles.panelLink}>
            <Icon name="mic" size={16} />
            <span>{copy.mushafPractisePage}</span>
          </Link>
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
            <Link
              href={`/recite/practise?surah=${selectedAyah.surah}&from=${selectedAyah.ayah}`}
              className={styles.ayahAction}
            >
              <Icon name="mic" size={16} />
              <span>{copy.mushafActionPractise}</span>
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
