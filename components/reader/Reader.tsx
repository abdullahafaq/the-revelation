'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FolderPicker } from '@/components/folders/FolderPicker';
import { ShortcutsDialog } from '@/components/ui/ShortcutsDialog';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useToast } from '@/components/ui/Toast';
import { consumeCoachTip } from '@/lib/onboarding/coach-tip';
import { DEFAULT_PREFS } from '@/lib/progress/local-store';
import { useProgress, useSyncStores } from '@/lib/progress/ProgressProvider';
import type { Goal, ReaderPrefs, ReadingSession } from '@/lib/progress/types';
import type { Verse } from '@/lib/qf/types';
import {
  ayahFromHash,
  isStoryHash,
  noteFromHash,
  readerHref,
  tafsirFromHash,
} from '@/lib/quran/route-params';
import { parseVerseKey } from '@/lib/quran/verse-key';
import {
  consumeAmbientContinue,
  markAmbientContinue,
  nextAmbientSurah,
  stepAmbientTextSize,
} from '@/lib/reader/ambient';
import { type BookmarkHome, intentsToReplay, mergeLoaded, withBookmark } from '@/lib/reader/bookmarks';
import { readerKeyAction } from '@/lib/reader/keys';
import { chosenReciterId } from '@/lib/reader/reciter';
import {
  applyFollowAyah,
  DESKTOP_DOCK_MIN,
  FOLLOW_DEBOUNCE_MS,
  type FollowBaseline,
  followTargetAyah,
  isDockedPanel,
  isVerseView,
  openVerseTab,
  resolveFollowUpdate,
  type StudyPanelState,
  type StudyPanelView,
  tapWordInReader,
} from '@/lib/reader/study-panel';
import { chosenTranslationId, withChosenText } from '@/lib/reader/translation';
import type { ReaderCopy, ReaderData } from '@/lib/reader/types';
import { useChosenTranslation } from '@/lib/reader/use-chosen-translation';
import { useCurrentVerse } from '@/lib/reader/use-current-verse';
import { usePlayingTitle } from '@/lib/reader/use-playing-title';
import { useReadingActivity } from '@/lib/reader/use-reading-activity';
import { useRecitation } from '@/lib/reader/use-recitation';
import { useVersePages } from '@/lib/reader/use-verse-pages';
import { reportHref } from '@/lib/report/report-href';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import { MODAL_OPEN } from '@/lib/ui/modal';
import { AaPanel } from './AaPanel';
import { AmbientPlayer } from './AmbientPlayer';
import { Bismillah } from './Bismillah';
import { CoachTip } from './CoachTip';
import { LoadMore } from './LoadMore';
import { Moment } from './Moment';
import { Player } from './Player';
import styles from './Reader.module.css';
import { ReaderBar } from './ReaderBar';
import { ReaderHero } from './ReaderHero';
import { ReaderSheet } from './ReaderSheet';
import { ReadingView } from './ReadingView';
import { ShareVerseImageDialog } from './ShareVerseImageDialog';
import { SurahEnd } from './SurahEnd';
import { TranslationStatus } from './TranslationStatus';
import { type VerseActions, VerseRow } from './VerseRow';

interface ReaderProps {
  data: ReaderData;
  t: ReaderCopy;
}

/** How long a verse must stay at the top before it becomes the Continue point (board: 2.5s). */
const SESSION_DWELL_MS = 2500;
/** About a second of frames to wait for a new row to commit before giving up on scrolling to it. */
const ROW_WAIT_FRAMES = 60;

function rowWhenRendered(id: string): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    let frames = 0;
    const look = () => {
      const row = document.getElementById(id);
      if (row || ++frames >= ROW_WAIT_FRAMES) resolve(row);
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
/** A tapped word stays lit this long while its audio plays (board: 700ms). */
const WORD_FLASH_MS = 700;
/** The recitation stops pulling the page along for this long after the reader scrolls. */
const FOLLOW_PAUSE_MS = 2000;

const withKey = (verse: Verse) => `${verse.text} (${verse.key})`;
const withTranslation = (verse: Verse) => `${verse.text}\n\n${verse.translation} (${verse.key})`;

const WIDE_QUERY = `(min-width: ${DESKTOP_DOCK_MIN}px)`;
function subscribeWide(onChange: () => void) {
  const list = window.matchMedia(WIDE_QUERY);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}
const readWide = () => window.matchMedia(WIDE_QUERY).matches;
const serverWide = () => false;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The surah reader: everything below the site nav that reacts to the reader. */
/** How long the per-surah resume chip stays visible before hiding itself (D-134). */
const RESUME_CHIP_MS = 8000;

export function Reader({ data, t }: ReaderProps) {
  const { surah } = data;
  const router = useRouter();
  const store = useProgress();
  const { local, quranId } = useSyncStores();
  // The verse being filed into a folder, while Save to a folder is open.
  const [filing, setFiling] = useState<string | null>(null);
  const home: BookmarkHome = store === local ? 'device' : 'account';
  const hasMoment = data.story.moment !== null;
  const toast = useToast();
  const list = useRef<HTMLDivElement>(null);
  // A chosen translation's page must arrive with its ayahs, so it is fetched beside them (D-086).
  const translationPage = useRef<(page: number) => Promise<void>>(() => Promise.resolve());
  const withTranslationPage = useCallback((page: number) => translationPage.current(page), []);
  const pages = useVersePages(surah.number, data.firstPage, withTranslationPage);

  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  // False until the saved prefs are read; until then the pre-paint script's values stand.
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const translationId = chosenTranslationId(
    data.translations,
    prefs.translationId,
    data.defaultTranslationId,
  );
  const rawVerses = pages.verses;
  const verseKeys = useMemo(() => rawVerses.map((v) => v.key), [rawVerses]);
  const chosen = useChosenTranslation({
    surah: surah.number,
    translationId: translationId === data.defaultTranslationId ? null : translationId,
    verseKeys,
    bismillah: surah.bismillah,
  });
  translationPage.current = chosen.loadPage;
  const chosenTexts = chosen.texts;
  // One translation for the whole page: the chosen one once it covers every ayah, else the default.
  const verses = useMemo(
    () => (chosenTexts ? rawVerses.map((v) => withChosenText(v, chosenTexts[v.key])) : rawVerses),
    [rawVerses, chosenTexts],
  );
  const translationName = (id: number) =>
    data.translations.find((t) => t.id === id)?.name ?? data.translationName;
  const shownTranslationName = chosenTexts ? translationName(translationId) : data.translationName;
  const pageData = useMemo(
    () =>
      chosenTexts
        ? {
            ...data,
            translationName: shownTranslationName,
            bismillah: { ...data.bismillah, translation: chosenTexts['1:1'] ?? data.bismillah.translation },
          }
        : data,
    [data, chosenTexts, shownTranslationName],
  );
  const rows = `${verses.length}:${prefs.mode}:${prefs.readingTab}`;
  const current = useCurrentVerse(list, rows);
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  // Verses toggled since the store's list started loading, as the reader left them, so a late load
  // keeps them; and a count per verse, so only a verse's latest toggle may settle or undo it.
  const touched = useRef(new Map<string, boolean>());
  const toggles = useRef(new Map<string, number>());
  // Which store's list this is: a write answered after the store changed (sign-in, sign-out,
  // expiry) belongs to the old one and must not touch the new one's view.
  const generation = useRef(0);
  // Where the list last loaded from, so taps made on this device while the account loaded follow it.
  const loadedFrom = useRef<BookmarkHome | null>(null);
  const [lastSession, setLastSession] = useState<ReadingSession | null>(null);
  const [savedSurahAyah, setSavedSurahAyah] = useState<number | null>(null);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [hasInitialHash] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash.length > 1 : false,
  );
  const [readMap, setReadMap] = useState<Record<number, string>>({});
  const [goal, setGoal] = useState<Goal | null>(null);
  const read = readMap[surah.number] !== undefined;
  const [flash, setFlash] = useState<{ key: string; position: number } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [aaOpen, setAaOpen] = useState(false);
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [ambientAyah, setAmbientAyah] = useState(1);
  const [ambientEnded, setAmbientEnded] = useState(false);
  const [ambientPinBar, setAmbientPinBar] = useState(false);
  const ambientButtonRef = useRef<HTMLButtonElement>(null);
  /** Whichever button opened ambient (the header's or the reader bar's), so closing returns there. */
  const ambientTrigger = useRef<HTMLElement | null>(null);
  const ambientOpenRef = useRef(false);
  ambientOpenRef.current = ambientOpen;
  const [sheet, setSheet] = useState<StudyPanelState>({ view: null, open: false });
  const [momentOpen, setMomentOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shareImageVerse, setShareImageVerse] = useState<Verse | null>(null);
  const wide = useSyncExternalStore(subscribeWide, readWide, serverWide);
  const [coachTip, setCoachTip] = useState(false);
  const closeCoachTip = useCallback(() => setCoachTip(false), []);
  // Read once after mount: only a /welcome start leaves the flag, so a reload or a direct visit never shows it.
  useEffect(() => {
    if (consumeCoachTip(surah.number)) setCoachTip(true);
  }, [surah.number]);
  const docked = isDockedPanel(sheet.view, sheet.open, wide);
  const dockedMode = wide && isVerseView(sheet.view);
  const followBaseline = useRef<FollowBaseline>(null);
  const followTimer = useRef(0);
  const manualPickUntil = useRef(0);
  const liveFollowAyah = useRef<number | null>(null);
  const recordManualPick = useCallback(() => {
    window.clearTimeout(followTimer.current);
    followBaseline.current = liveFollowAyah.current;
    // Absorb any IntersectionObserver settle callback from clicking/opening the panel itself.
    manualPickUntil.current = performance.now() + 150;
  }, []);
  const openSheet = useCallback(
    (view: StudyPanelView) => {
      recordManualPick();
      setAaOpen(false);
      setSheet({ view, open: true });
    },
    [recordManualPick],
  );

  const updatePrefs = useCallback(
    (patch: Partial<ReaderPrefs>) => {
      setPrefs((was) => ({ ...was, ...patch }));
      void store.setPrefs(patch).then(setPrefs);
    },
    [store],
  );

  // The theme and text sizes live on <html> (the pre-paint script set them first), so the page
  // behind the footer follows Night too; they leave with the reader.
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

  const reciterId = chosenReciterId(data.reciters, prefs.reciterId, data.defaultReciterId);
  const recitation = useRecitation({
    surah: surah.number,
    reciterId,
    ensureLoaded: pages.ensureLoaded,
    onError: () => toast({ message: t.surah.playerError }),
  });
  useReadingActivity({
    container: list,
    rows,
    surah: surah.number,
    store: quranId,
    playing: recitation.state === 'playing',
  });
  // Ambient mode has its own player, so opening and closing it never leaves the reader's verse
  // buttons, highlight and follow-along out of step with what is actually playing (D-094).
  const ambientRecitation = useRecitation({
    surah: surah.number,
    reciterId,
    ensureLoaded: pages.ensureLoaded,
    onError: () => toast({ message: t.surah.playerError }),
    onEnded: () => {
      if (ambientOpenRef.current) setAmbientEnded(true);
    },
  });
  const playingKey = recitation.state === 'off' ? null : (recitation.current?.verseKey ?? null);
  const activeTitleKey =
    recitation.state === 'playing'
      ? (recitation.current?.verseKey ?? null)
      : ambientRecitation.state === 'playing'
        ? (ambientRecitation.current?.verseKey ?? null)
        : null;
  usePlayingTitle({
    active: activeTitleKey !== null,
    surah: surah.name,
    verseKey: activeTitleKey,
    template: t.surah.playingTabTitle,
  });
  // The verse the page may mark as playing: none when the timings don't fit the file (D-033).
  const litKey = recitation.synced ? playingKey : null;
  const firstKey = `${surah.number}:1`;

  useEffect(() => {
    let live = true;
    const replay = intentsToReplay(touched.current, loadedFrom.current, home);
    loadedFrom.current = home;
    touched.current = new Map(replay);
    generation.current += 1;
    const gen = generation.current;
    // Intents, not toggles, so sending one again is safe; the new list keeps them while they go.
    for (const [key, on] of replay) {
      const turn = toggles.current.get(key);
      store.setBookmark(key, on).catch(() => {
        if (generation.current !== gen || toggles.current.get(key) !== turn) return;
        touched.current.delete(key);
        setBookmarks((current) => withBookmark(current, key, !on));
      });
    }
    // Each account read falls back on its own, so one failing Quran ID call never costs the page the rest.
    void Promise.all([
      store.getPrefs(),
      store.getBookmarks().catch((): string[] => []),
      store.getLastSession().catch(() => null),
      store.getReadSurahs(),
      store.getGoal(),
      store.getSurahPositions().catch((): Record<number, number> => ({})),
    ]).then(([savedPrefs, savedBookmarks, session, readSurahs, savedGoal, positions]) => {
      if (!live) return;
      // The Moment never opens by itself (D-120): every surah has one, and opening it on each first visit got in the way of reading.
      setPrefs(savedPrefs);
      setPrefsLoaded(true);
      setBookmarks(mergeLoaded(savedBookmarks, touched.current));
      setLastSession(session);
      setSavedSurahAyah(positions[surah.number] ?? null);
      setReadMap(readSurahs);
      setGoal(savedGoal);
    });
    return () => {
      live = false;
    };
  }, [store, home, surah.number]);

  // The Moment's "listen for" ayah may sit past the first 50; fetch its page while the Moment opens.
  const highlightAyah = data.story.moment ? (parseVerseKey(data.story.moment.highlight)?.from ?? null) : null;
  useEffect(() => {
    if (momentOpen && highlightAyah !== null) void pages.ensureLoaded(highlightAyah);
  }, [momentOpen, highlightAyah, pages.ensureLoaded]);

  // The verse at the top becomes the Continue point once the reader has stayed on it.
  useEffect(() => {
    if (current === null) return;
    const timer = window.setTimeout(() => {
      // A missed Continue point is replaced by the next one, so a failure needs no answer.
      store
        .saveSession({ surah: surah.number, ayah: current, at: new Date().toISOString() })
        .catch(() => undefined);
      store.saveSurahPosition(surah.number, current).catch(() => undefined);
    }, SESSION_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [current, store, surah.number]);

  // The page follows the recitation, unless the reader has just scrolled it themselves.
  const userScrolledAt = useRef(0);
  useEffect(() => {
    const mark = () => {
      userScrolledAt.current = performance.now();
    };
    window.addEventListener('wheel', mark, { passive: true });
    window.addEventListener('touchmove', mark, { passive: true });
    return () => {
      window.removeEventListener('wheel', mark);
      window.removeEventListener('touchmove', mark);
    };
  }, []);
  useEffect(() => {
    if (!litKey || recitation.state !== 'playing') return;
    if (performance.now() - userScrolledAt.current < FOLLOW_PAUSE_MS) return;
    const row = document.getElementById(`ayah-${litKey.split(':')[1]}`);
    if (!row) return;
    const { top, bottom } = row.getBoundingClientRect();
    if (top >= 140 && bottom <= window.innerHeight - 96) return;
    row.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [litKey, recitation.state]);

  const scrollToAyah = useCallback(
    async (ayah: number) => {
      if (!(await pages.ensureLoaded(ayah))) return;
      // A freshly loaded page of rows can take more than a frame to commit: wait for the row.
      const row = await rowWhenRendered(`ayah-${ayah}`);
      row?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    },
    [pages.ensureLoaded],
  );

  // `/quran/2#ayah-142` (a juz card) may point past the first page, which the browser can't scroll
  // to on its own: load that page, then go there. Read once, on arrival.
  const hashChecked = useRef(false);
  useEffect(() => {
    if (hashChecked.current) return;
    hashChecked.current = true;
    if (isStoryHash(window.location.hash)) {
      if (data.story.behind.length === 0) return;
      openSheet({ kind: 'story' });
      return;
    }
    const note = noteFromHash(window.location.hash, surah.versesCount);
    if (note !== null) {
      // The sheet shows the ayah whether or not its page has loaded; the page behind it follows.
      openSheet({ kind: 'verse', ayah: note, tab: 'reflections', toNote: true });
      void scrollToAyah(note);
      return;
    }
    const tafsir = tafsirFromHash(window.location.hash, surah.versesCount);
    if (tafsir !== null) {
      openSheet({ kind: 'verse', ayah: tafsir, tab: 'tafsir' });
      void scrollToAyah(tafsir);
      return;
    }
    const at = ayahFromHash(window.location.hash, surah.versesCount);
    if (at === null || at === 1) return;
    const arrived = performance.now();
    // Loading the pages above can take a while; once the reader scrolls on their own, leave them be.
    void pages.ensureLoaded(at).then((loaded) => {
      if (loaded && userScrolledAt.current < arrived) void scrollToAyah(at);
    });
  }, [pages.ensureLoaded, scrollToAyah, surah.versesCount, data.story.behind.length, openSheet]);

  const copyText = useCallback(
    async (text: string, message: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast({ message });
      } catch {
        toast({ message: t.toasts.copyUnavailable });
      }
    },
    [toast, t.toasts.copyUnavailable],
  );

  // One word clip at a time, and one flash timer, so quick taps never overlap or cut each other off.
  const wordAudio = useRef<HTMLAudioElement | null>(null);
  const flashTimer = useRef(0);
  useEffect(
    () => () => {
      wordAudio.current?.pause();
      window.clearTimeout(flashTimer.current);
    },
    [],
  );

  const playWord = useCallback(
    (verse: Verse, position: number) => {
      const url = verse.words.find((w) => w.position === position)?.audioUrl;
      if (!url) return;
      recitation.pause();
      wordAudio.current?.pause();
      wordAudio.current = new Audio(url);
      void wordAudio.current.play().catch(() => undefined);
      setFlash({ key: verse.key, position });
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(null), WORD_FLASH_MS);
    },
    [recitation],
  );

  // The row handlers read the latest state through a ref, so `actions` never changes identity and
  // the memoised rows don't all re-render as the recitation moves word by word.
  const handlers: VerseActions = {
    play: (key) => {
      if (playingKey === key && recitation.state === 'playing') recitation.pause();
      else void recitation.playFrom(key);
    },
    bookmark: (key) => {
      const on = !bookmarks.has(key);
      const turn = (toggles.current.get(key) ?? 0) + 1;
      toggles.current.set(key, turn);
      const gen = generation.current;
      // Only this verse changes, and only by its latest tap on the same store: a failure never
      // undoes another verse, and an old store's answer never lands in the new one's view.
      const ours = () => toggles.current.get(key) === turn && generation.current === gen;
      const settle = (value: boolean) => {
        if (!ours()) return;
        touched.current.set(key, value);
        setBookmarks((current) => withBookmark(current, key, value));
      };
      settle(on);
      // The reader's intent, not a toggle, so a list out of date elsewhere can't invert the tap.
      store.setBookmark(key, on).then(
        (now) => {
          settle(now);
          toast({ message: now ? fill(t.toasts.bookmarked, { key }) : t.toasts.bookmarkRemoved });
        },
        () => {
          if (!ours()) return;
          // Not saved: a list still loading is the truth for this verse again.
          touched.current.delete(key);
          setBookmarks((current) => withBookmark(current, key, !on));
        },
      );
    },
    file: (key) => setFiling(key),
    copy: (verse, translation) =>
      void copyText(
        translation ? withTranslation(verse) : withKey(verse),
        translation
          ? fill(t.toasts.copiedWithTranslation, { key: verse.key })
          : fill(t.toasts.copied, { label: verse.key }),
      ),
    share: (verse) => {
      const text = withTranslation(verse);
      if (typeof navigator.share === 'function') {
        navigator.share({ text }).catch(() => undefined);
      } else {
        void copyText(text, fill(t.toasts.copiedWithTranslation, { key: verse.key }));
      }
    },
    sheet: (key, tab) => {
      recordManualPick();
      setAaOpen(false);
      setSheet(openVerseTab(Number(key.split(':')[1]), tab));
    },
    compare: (key) => {
      recordManualPick();
      setAaOpen(false);
      setSheet({ view: { kind: 'compare', ayah: Number(key.split(':')[1]) }, open: true });
    },
    shareImage: (verse) => setShareImageVerse(verse),
    story: (index) => openSheet({ kind: 'verse-story', index }),
    word: (verse, position) => {
      playWord(verse, position);
      if (docked) {
        recordManualPick();
        setSheet((was) => tapWordInReader(was, verse.number, position, true));
      }
    },
  };
  const latest = useRef(handlers);
  latest.current = handlers;
  const actions = useMemo<VerseActions>(
    () => ({
      play: (key) => latest.current.play(key),
      bookmark: (key) => latest.current.bookmark(key),
      file: (key) => latest.current.file(key),
      copy: (verse, translation) => latest.current.copy(verse, translation),
      share: (verse) => latest.current.share(verse),
      sheet: (key, tab) => latest.current.sheet(key, tab),
      compare: (key) => latest.current.compare?.(key),
      shareImage: (verse) => latest.current.shareImage?.(verse),
      story: (index) => latest.current.story(index),
      word: (verse, position) => latest.current.word(verse, position),
    }),
    [],
  );

  // Keyboard: space plays or pauses, ←/→ move a verse, B bookmarks it (PRD reader row).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const action = readerKeyAction({
        key: event.key,
        target: target ? { tagName: target.tagName, isContentEditable: target.isContentEditable } : null,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
      });
      if (
        !action ||
        action === 'escape' ||
        aaOpen ||
        ambientOpen ||
        (sheet.open && !docked) ||
        momentOpen ||
        shortcutsOpen
      )
        return;
      // A control that already used the key (a radiogroup, the ⋯ menu) or any open modal keeps it.
      if (
        event.defaultPrevented ||
        target?.closest('[role="radiogroup"], [role="menu"], [role="dialog"]') ||
        document.querySelector(MODAL_OPEN)
      )
        return;
      event.preventDefault();
      if (action === 'help') {
        setShortcutsOpen(true);
        return;
      }
      if (action === 'recite') {
        router.push('/recite');
        return;
      }
      const playingAyah = playingKey ? Number(playingKey.split(':')[1]) : null;
      // While playing, the recitation is "here"; once paused, the verse picked with ←/→ is.
      const here =
        (recitation.state === 'playing' ? playingAyah : null) ?? selected ?? playingAyah ?? current ?? 1;
      if (action === 'toggle') recitation.toggle(`${surah.number}:${here}`);
      else if (action === 'bookmark') actions.bookmark(`${surah.number}:${here}`);
      else if (action === 'tafsir') openSheet({ kind: 'verse', ayah: here, tab: 'tafsir' });
      else if (recitation.state === 'playing') recitation.step(action === 'next' ? 1 : -1);
      else {
        const to = Math.min(surah.versesCount, Math.max(1, here + (action === 'next' ? 1 : -1)));
        setSelected(to);
        void scrollToAyah(to);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [
    playingKey,
    selected,
    current,
    recitation,
    actions,
    openSheet,
    router,
    scrollToAyah,
    surah.number,
    surah.versesCount,
    aaOpen,
    ambientOpen,
    sheet.open,
    docked,
    momentOpen,
    shortcutsOpen,
  ]);

  // Each "behind" paragraph about some ayahs gets an "Its story" chip on its first ayah.
  const storyAt = useMemo(() => {
    const at = new Map<number, number>();
    data.story.behind.forEach((paragraph, index) => {
      const range = paragraph.verses ? parseVerseKey(paragraph.verses) : null;
      if (range && range.surah === surah.number && !at.has(range.from)) at.set(range.from, index);
    });
    return at;
  }, [data.story.behind, surah.number]);

  const facts = fill(t.surah.factsLine, {
    era: surah.place === 'madinah' ? t.surah.eraMadani : t.surah.eraMakkan,
    ordinal: ordinal(surah.revealed),
    n: surah.versesCount,
    id: data.era.id,
    title: data.era.title,
  });
  // Set while a mark-read is in flight, so the end block's observer can't double it.
  const marking = useRef(false);
  const markRead = useCallback(async () => {
    await store.markSurahRead(surah.number);
    setReadMap(await store.getReadSurahs());
  }, [store, surah.number]);
  const unmarkRead = useCallback(async () => {
    marking.current = false;
    await store.unmarkSurahRead(surah.number);
    setReadMap(await store.getReadSurahs());
    toast({ message: t.toasts.markedUnread });
  }, [store, surah.number, toast, t.toasts.markedUnread]);
  const reachedEnd = (): boolean => {
    if (read) return true;
    // A very short surah on a tall screen can show its end block on arrival; only reading counts.
    if (marking.current || momentOpen || window.scrollY === 0) return false;
    marking.current = true;
    void markRead().then(() =>
      toast({
        message: fill(t.toasts.markedRead, { surah: surah.name }),
        action: { label: t.common.undo, onAction: () => void unmarkRead() },
      }),
    );
    return true;
  };

  const lineVerse = verses.find((v) => v.number === (litKey ? Number(litKey.split(':')[1]) : (current ?? 1)));
  const pageLine = lineVerse
    ? fill(t.surah.pageLine, { page: lineVerse.page, juz: lineVerse.juz, hizb: lineVerse.hizb })
    : null;
  const switchMode = (mode: ReaderPrefs['mode']) => {
    const at = current;
    updatePrefs({ mode });
    if (at !== null) void scrollToAyah(at);
  };
  const litAyah = litKey ? Number(litKey.split(':')[1]) : null;
  const playingAyah = recitation.state === 'playing' ? litAyah : null;
  liveFollowAyah.current = playingAyah ?? current;
  const followTarget = docked
    ? followTargetAyah({
        followAlong: prefs.followAlong,
        playingAyah,
        currentAyah: current,
      })
    : null;
  const followAyah = followTarget?.ayah ?? null;
  const followImmediate = followTarget?.immediate ?? false;
  useEffect(() => {
    window.clearTimeout(followTimer.current);
    const target = followAyah === null ? null : { ayah: followAyah, immediate: followImmediate };
    if (
      target &&
      !target.immediate &&
      followBaseline.current !== 'jump' &&
      performance.now() < manualPickUntil.current
    ) {
      followBaseline.current = target.ayah;
      return;
    }
    const update = resolveFollowUpdate(target, followBaseline.current);
    if (!update) return;
    if (update.immediate) {
      followBaseline.current = update.ayah;
      setSheet((was) => applyFollowAyah(was, update.ayah));
      return;
    }
    followTimer.current = window.setTimeout(() => {
      followBaseline.current = update.ayah;
      setSheet((was) => applyFollowAyah(was, update.ayah));
    }, FOLLOW_DEBOUNCE_MS);
    return () => window.clearTimeout(followTimer.current);
  }, [followAyah, followImmediate]);

  const candidateResumeAyah =
    savedSurahAyah && savedSurahAyah > 1
      ? savedSurahAyah
      : lastSession && lastSession.surah === surah.number && lastSession.ayah > 1
        ? lastSession.ayah
        : null;
  const resumeAyah =
    !hasInitialHash && !resumeDismissed && candidateResumeAyah !== null && !read && prefs.mode === 'verse'
      ? candidateResumeAyah
      : null;

  useEffect(() => {
    if (resumeAyah === null) return;
    const timer = window.setTimeout(() => setResumeDismissed(true), RESUME_CHIP_MS);
    return () => window.clearTimeout(timer);
  }, [resumeAyah]);

  // Ambient mode: continuation handoff on mount, sync with playing ayah, open/exit/step handlers.
  const ambientHandoffChecked = useRef(false);
  useEffect(() => {
    if (ambientHandoffChecked.current) return;
    ambientHandoffChecked.current = true;
    if (consumeAmbientContinue(surah.number)) {
      setAmbientAyah(1);
      setAmbientEnded(false);
      setAmbientOpen(true);
      void ambientRecitation.playFrom(firstKey);
    }
  }, [surah.number, firstKey, ambientRecitation.playFrom]);

  const activePlayingAyah = playingKey ? Number(playingKey.split(':')[1]) : null;
  const ambientPlayingKey =
    ambientRecitation.state === 'off' ? null : (ambientRecitation.current?.verseKey ?? null);
  const ambientPlayingAyah = ambientPlayingKey ? Number(ambientPlayingKey.split(':')[1]) : null;
  const ambientActive = ambientRecitation.state === 'playing' || ambientRecitation.state === 'loading';
  useEffect(() => {
    if (ambientOpen && ambientPlayingAyah !== null) {
      setAmbientAyah(ambientPlayingAyah);
      if (ambientRecitation.state === 'playing') setAmbientEnded(false);
    }
  }, [ambientOpen, ambientPlayingAyah, ambientRecitation.state]);

  const openAmbient = useCallback(() => {
    // Ambient picks up where the reader is: the ayah playing, else the one on screen.
    const startAyah = activePlayingAyah ?? current ?? 1;
    ambientTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (recitation.state === 'playing' || recitation.state === 'loading') recitation.pause();
    setAmbientAyah(startAyah);
    setAmbientEnded(false);
    setAaOpen(false);
    setAmbientOpen(true);
    void pages.ensureLoaded(startAyah);
    void ambientRecitation.playFrom(`${surah.number}:${startAyah}`);
  }, [activePlayingAyah, current, surah.number, pages.ensureLoaded, recitation, ambientRecitation]);

  const exitAmbient = useCallback(() => {
    // Closing lands the reader on the ayah ambient reached and, if it was playing, carries on
    // there with the reader's own player, so the verse buttons and highlight follow as usual.
    const returnAyah = ambientPlayingAyah ?? ambientAyah;
    const wasPlaying = ambientActive;
    ambientRecitation.stop();
    setAmbientOpen(false);
    setAmbientEnded(false);
    setAmbientPinBar(true);
    userScrolledAt.current = 0;
    void scrollToAyah(returnAyah);
    if (wasPlaying) void recitation.playFrom(`${surah.number}:${returnAyah}`);
    requestAnimationFrame(() => {
      const trigger = ambientTrigger.current;
      (trigger?.isConnected ? trigger : ambientButtonRef.current)?.focus({ preventScroll: true });
    });
    window.setTimeout(() => setAmbientPinBar(false), 1200);
  }, [
    ambientPlayingAyah,
    ambientAyah,
    ambientActive,
    ambientRecitation,
    recitation,
    surah.number,
    scrollToAyah,
  ]);

  const stepAmbient = useCallback(
    (dir: 1 | -1) => {
      const base = ambientRecitation.state === 'playing' ? (ambientPlayingAyah ?? ambientAyah) : ambientAyah;
      const next = Math.min(surah.versesCount, Math.max(1, base + dir));
      if (next === base) return;
      setAmbientAyah(next);
      setAmbientEnded(false);
      void pages.ensureLoaded(next);
      if (ambientActive) void ambientRecitation.playFrom(`${surah.number}:${next}`);
    },
    [
      ambientPlayingAyah,
      ambientAyah,
      ambientActive,
      surah.versesCount,
      surah.number,
      pages.ensureLoaded,
      ambientRecitation,
    ],
  );

  const continueAmbientNext = useCallback(
    (next: { number: number }) => {
      markAmbientContinue(next.number);
      router.push(readerHref(next.number));
    },
    [router],
  );

  const ambientNextSurah = nextAmbientSurah(prefs.roadOrder, data.neighbours);
  const shownAmbientAyah =
    ambientRecitation.state === 'playing' ? (ambientPlayingAyah ?? ambientAyah) : ambientAyah;

  return (
    <div
      className={`${styles.reader} ${surahNameFont.variable}`}
      data-reader=""
      data-player={recitation.state === 'off' ? undefined : ''}
      data-study-panel={docked ? '' : undefined}
    >
      <ReaderHero
        image={data.image}
        nameArabic={surah.nameArabic}
        title={fill(t.surah.surahTitle, { n: surah.number, name: surah.name, meaning: surah.meaning })}
        facts={facts}
        storyLine={data.story.line}
        listenLabel={recitation.state === 'playing' ? t.surah.pauseButton : t.surah.listenButton}
        playing={recitation.state === 'playing'}
        onListen={() => recitation.toggle(firstKey)}
        story={
          hasMoment
            ? { label: t.surah.watchStoryButton, onOpen: () => setMomentOpen(true) }
            : data.story.behind.length > 0
              ? { label: t.surah.storyBehindButton, onOpen: () => openSheet({ kind: 'story' }) }
              : null
        }
        info={{ label: t.surah.surahInfoButton, onOpen: () => openSheet({ kind: 'info' }) }}
        ambient={{ label: t.surah.ambientHeroButton, onOpen: openAmbient }}
        tip={
          // Never under the Moment, so the tip is seen in front of the reader.
          coachTip && prefsLoaded && !momentOpen ? (
            <CoachTip
              label={t.coachTip.label}
              text={t.coachTip.text}
              study={wide ? t.coachTip.study : null}
              closeLabel={t.coachTip.close}
              onClose={closeCoachTip}
            />
          ) : null
        }
        resume={
          resumeAyah === null
            ? null
            : {
                label: fill(t.surah.continueAt, { key: `${surah.number}:${resumeAyah}` }),
                onResume: () => {
                  setResumeDismissed(true);
                  void scrollToAyah(resumeAyah);
                },
              }
        }
      />
      <ReaderBar
        t={t.surah}
        backHref="/quran"
        backLabel={t.nav.quran}
        name={surah.name}
        pageLine={pageLine}
        mode={prefs.mode}
        onMode={switchMode}
        aaOpen={aaOpen}
        onAa={() => setAaOpen((open) => !open)}
        ambientOpen={ambientOpen}
        onAmbient={openAmbient}
        ambientRef={ambientButtonRef}
        pinned={aaOpen || ambientPinBar}
      />
      {aaOpen ? (
        <AaPanel
          t={t.surah}
          prefs={prefs}
          previewWord={
            data.firstPage.verses[0]?.words
              .slice(0, 2)
              .map((w) => w.text)
              .join(' ') ?? ''
          }
          translations={data.translations}
          translationId={translationId}
          reciters={data.reciters}
          reciterId={reciterId}
          closeLabel={t.common.close}
          onChange={(patch) => (patch.mode ? switchMode(patch.mode) : updatePrefs(patch))}
          onClose={() => setAaOpen(false)}
          onShortcuts={() => {
            setAaOpen(false);
            setShortcutsOpen(true);
          }}
        />
      ) : null}
      <div className={styles.page}>
        {surah.bismillah ? <Bismillah {...pageData.bismillah} /> : null}
        <div ref={list} className={styles.list}>
          <TranslationStatus
            status={chosen.status}
            loadingText={fill(t.translations.loading, {
              name: translationName(translationId),
              fallback: data.translationName,
            })}
            errorText={fill(t.translations.error, {
              name: translationName(translationId),
              fallback: data.translationName,
            })}
            retryLabel={t.common.tryAgain}
            onRetry={chosen.retry}
          />
          {prefs.mode === 'reading' ? (
            <ReadingView
              t={t.surah}
              verses={verses}
              tab={prefs.readingTab}
              onTab={(readingTab) => updatePrefs({ readingTab })}
              playing={
                litAyah === null
                  ? null
                  : {
                      ayah: litAyah,
                      word: recitation.current?.word ?? null,
                      on: recitation.state === 'playing',
                    }
              }
              selected={selected}
              onWord={actions.word}
              partial={pages.status !== 'done'}
            />
          ) : (
            verses.map((verse) => (
              <VerseRow
                key={verse.key}
                verse={verse}
                surahName={surah.name}
                t={t.surah}
                reportHref={reportHref({
                  context: `${surah.name} ${verse.key}`,
                  url: `${data.siteUrl}/quran/${surah.number}#ayah-${verse.number}`,
                  template: data.reportTemplate,
                })}
                textIssueReportHref={reportHref({
                  context: `${surah.name} ${verse.key}`,
                  url: `${data.siteUrl}/quran/${surah.number}#ayah-${verse.number}`,
                  translation: shownTranslationName,
                  template: data.textIssueReportTemplate,
                })}
                quranComVerseUrl={data.quranComVerseUrl}
                bookmarked={bookmarks.has(verse.key)}
                canFile={quranId !== null}
                audio={
                  litKey === verse.key
                    ? recitation.state === 'playing'
                      ? 'playing'
                      : 'paused'
                    : selected === verse.number
                      ? 'paused'
                      : null
                }
                activeWord={
                  flash?.key === verse.key
                    ? flash.position
                    : litKey === verse.key
                      ? (recitation.current?.word ?? null)
                      : null
                }
                wordByWord={prefs.wordByWord}
                storyIndex={storyAt.get(verse.number) ?? null}
                actions={actions}
              />
            ))
          )}
          <LoadMore
            status={pages.status}
            loadingLabel={fill(t.surah.restLoadingAria, { surah: surah.name })}
            errorText={t.surah.restError}
            retryLabel={t.common.tryAgain}
            onLoad={pages.loadNext}
          />
        </div>
        {pages.status === 'done' ? (
          <SurahEnd
            data={pageData}
            t={t}
            read={readMap}
            goal={goal}
            reciterName={data.reciters.find((r) => r.id === reciterId)?.name ?? ''}
            onReached={reachedEnd}
            onUndo={() => void unmarkRead()}
            onInfo={() => openSheet({ kind: 'info' })}
            onStory={() => openSheet({ kind: 'story' })}
            onVerseSheet={(tab) => openSheet({ kind: 'verse', ayah: 1, tab })}
          />
        ) : null}
      </div>
      <ReaderSheet
        view={sheet.view}
        open={sheet.open}
        docked={dockedMode}
        followAlong={prefs.followAlong}
        onFollowAlong={(followAlong) => {
          window.clearTimeout(followTimer.current);
          manualPickUntil.current = 0;
          followBaseline.current = followAlong ? 'jump' : null;
          updatePrefs({ followAlong });
        }}
        activeWord={flash}
        onPlayWord={playWord}
        data={pageData}
        t={t}
        verses={verses}
        onView={(view) => {
          recordManualPick();
          setSheet({ view, open: true });
        }}
        onClose={() => setSheet((was) => ({ ...was, open: false }))}
        onReplayMoment={
          hasMoment
            ? () => {
                setSheet((was) => ({ ...was, open: false }));
                setMomentOpen(true);
              }
            : null
        }
        ensureLoaded={pages.ensureLoaded}
      />
      {quranId ? (
        <FolderPicker
          store={quranId}
          verseKey={filing}
          copy={t.folders}
          onClose={(key) => {
            setFiling(null);
            // Filing a verse bookmarks it on quran.com, and taking it out of its last folder can
            // drop the bookmark: the star follows what the account holds now.
            quranId.getBookmarks().then(
              (keys) => setBookmarks((current) => withBookmark(current, key, keys.includes(key))),
              () => undefined,
            );
          }}
        />
      ) : null}
      {momentOpen ? (
        <Moment
          data={data}
          t={t}
          highlight={verses.find((v) => v.key === data.story.moment?.highlight) ?? null}
          onClose={() => {
            setMomentOpen(false);
            void store.markMomentSeen(surah.number);
          }}
        />
      ) : null}
      {ambientOpen ? (
        <AmbientPlayer
          t={t.surah}
          surah={surah}
          image={data.image}
          scenes={data.ambientScenes}
          scene={prefs.ambientScene}
          verses={verses}
          ayahNumber={shownAmbientAyah}
          playing={ambientActive}
          loading={ambientRecitation.state === 'loading'}
          reciters={data.reciters}
          calmReciterIds={data.calmReciterIds}
          reciterId={reciterId}
          background={prefs.ambientBackground}
          backdrop={prefs.ambientBackdrop}
          showTranslation={prefs.ambientTranslation}
          arabicSize={prefs.arabicSize}
          translationSize={prefs.translationSize}
          nextSurah={ambientNextSurah}
          surahEnded={ambientEnded}
          onTogglePlay={() => {
            const key = `${surah.number}:${shownAmbientAyah}`;
            if (ambientRecitation.state === 'paused' && ambientPlayingAyah !== shownAmbientAyah) {
              void ambientRecitation.playFrom(key);
            } else {
              ambientRecitation.toggle(key);
            }
          }}
          onPause={ambientRecitation.pause}
          onStep={stepAmbient}
          onReciter={(id) => updatePrefs({ reciterId: id })}
          onBackground={(ambientBackground) => updatePrefs({ ambientBackground })}
          onBackdrop={(ambientBackdrop) => updatePrefs({ ambientBackdrop })}
          onScene={(ambientScene) => updatePrefs({ ambientScene })}
          onShowTranslation={(ambientTranslation) => updatePrefs({ ambientTranslation })}
          onTextSize={(dir) => updatePrefs(stepAmbientTextSize(prefs, dir))}
          onSetVolume={ambientRecitation.setVolume}
          onContinueNext={continueAmbientNext}
          onClearEnded={() => setAmbientEnded(false)}
          onExit={exitAmbient}
        />
      ) : null}
      {ambientOpen ? null : (
        <Player
          t={t.surah}
          surahNumber={surah.number}
          surahName={surah.name}
          versesCount={surah.versesCount}
          state={recitation.state}
          verseKey={playingKey}
          progress={recitation.progress}
          speed={recitation.speed}
          repeat={recitation.repeat}
          loop={recitation.loop}
          reciters={data.reciters}
          reciterId={reciterId}
          onToggle={() => recitation.toggle(firstKey)}
          onStep={recitation.step}
          onSpeed={recitation.cycleSpeed}
          onRepeat={recitation.toggleRepeat}
          onStartLoop={(from, to, rep) => recitation.startRangeLoop(from, to, rep, surah.versesCount)}
          onClearLoop={recitation.clearLoop}
          onStop={recitation.stop}
          onReciter={(id) => updatePrefs({ reciterId: id })}
        />
      )}
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} data={t.shortcuts} />
      <ShareVerseImageDialog
        verse={shareImageVerse}
        surahName={surah.name}
        sceneSrc={data.image.src}
        t={t.surah}
        onClose={() => setShareImageVerse(null)}
      />
    </div>
  );
}
