'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AmbientPlayer } from '@/components/ambient/AmbientPlayer';
import { AmbientStory } from '@/components/ambient/AmbientStory';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useToast } from '@/components/ui/Toast';
import { surahFromSearch } from '@/lib/ambient/browse';
import { totalSeconds } from '@/lib/ambient/length-label';
import type { AmbientPageCopy, AmbientPageData } from '@/lib/ambient/types';
import { useBookmarkSet } from '@/lib/ambient/use-bookmark-set';
import { useSurahVerses } from '@/lib/ambient/use-surah-verses';
import { useUpNext } from '@/lib/ambient/use-up-next';
import { DEFAULT_PREFS } from '@/lib/progress/local-store';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReaderPrefs } from '@/lib/progress/types';
import { chosenReciterId } from '@/lib/reader/reciter';
import { chosenTranslationId, withChosenText } from '@/lib/reader/translation';
import type { AmbientCopy } from '@/lib/reader/types';
import { useAmbient } from '@/lib/reader/use-ambient';
import { useChosenTranslation } from '@/lib/reader/use-chosen-translation';
import { usePlayingTitle } from '@/lib/reader/use-playing-title';
import { useSurahStory } from '@/lib/reader/use-surah-story';
import type { SearchChapter } from '@/lib/search/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientBrowser.module.css';
import { AmbientFeature } from './AmbientFeature';
import { AmbientPlaylists } from './AmbientPlaylists';
import { AmbientQueueBar } from './AmbientQueueBar';
import { AmbientQueueSheet } from './AmbientQueueSheet';
import { AmbientSurahs } from './AmbientSurahs';

interface AmbientBrowserProps {
  data: AmbientPageData;
  t: AmbientPageCopy;
  player: AmbientCopy;
}

/** What the page last asked the player for. A new object each time, so the same surah can start again. */
interface Request {
  surah: number;
  ayah: number;
  /** False for a link straight to a surah: it opens ready and waits for a tap. */
  play: boolean;
}

/**
 * /ambient below its hero: pick a surah and it plays at once in the ambient player, which lives here
 * and changes surah in place with one audio element. That way the next surah may start by itself on
 * iPhone, full screen holds, and Exit comes back to the same card and scroll position (D-168).
 * Nothing here touches the reader's saved place.
 */
export function AmbientBrowser({ data, t, player }: AmbientBrowserProps) {
  const store = useProgress();
  const upNext = useUpNext();
  const { bookmarks, toggle: toggleBookmark } = useBookmarkSet(store);
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [request, setRequest] = useState<Request | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [queueOpen, setQueueOpen] = useState(false);
  /** The button that opened the player, for the focus on the way back. */
  const opener = useRef<HTMLElement | null>(null);

  const byNumber = useMemo(() => new Map(data.surahs.map((s) => [s.number, s])), [data.surahs]);
  const surah = byNumber.get(request?.surah ?? data.suggested) ?? data.surahs[0];
  if (!surah) throw new Error('/ambient has no surahs');

  useEffect(() => {
    let live = true;
    void store.getPrefs().then((saved) => {
      if (live) setPrefs(saved);
    });
    return () => {
      live = false;
    };
  }, [store]);
  const updatePrefs = useCallback(
    (patch: Partial<ReaderPrefs>) => {
      setPrefs((was) => ({ ...was, ...patch }));
      void store.setPrefs(patch).then(setPrefs);
    },
    [store],
  );

  const translationId = chosenTranslationId(
    data.translations,
    prefs.translationId,
    data.defaultTranslationId,
  );
  // The chosen translation's page must arrive with its ayahs, so it is fetched beside them (D-086).
  const translationPage = useRef<(page: number) => Promise<void>>(() => Promise.resolve());
  const pages = useSurahVerses(
    surah.number,
    useCallback((page: number) => translationPage.current(page), []),
  );
  const verseKeys = useMemo(() => pages.verses.map((v) => v.key), [pages.verses]);
  const chosen = useChosenTranslation({
    surah: surah.number,
    translationId: translationId === data.defaultTranslationId ? null : translationId,
    verseKeys,
    bismillah: false,
  });
  translationPage.current = chosen.loadPage;
  const { texts } = chosen;
  const verses = useMemo(
    () => (texts ? pages.verses.map((v) => withChosenText(v, texts[v.key])) : pages.verses),
    [pages.verses, texts],
  );

  const reciterId = chosenReciterId(data.reciters, prefs.reciterId, data.defaultReciterId);
  const ambient = useAmbient({
    surah,
    reciterId,
    ensureLoaded: pages.ensureLoaded,
    restSeconds: prefs.ambientRest,
  });
  const latest = useRef(ambient);
  latest.current = ambient;
  usePlayingTitle({
    active: ambient.playingKey !== null,
    surah: surah.name,
    verseKey: ambient.playingKey,
    template: player.surah.playingTabTitle,
  });

  // The player's surah is set by the render the request causes, so it starts right after that one.
  useLayoutEffect(() => {
    if (!request) return;
    if (request.play) latest.current.start(request.ayah);
    else latest.current.prepare(request.ayah);
  }, [request]);

  const story = useSurahStory();
  const { open: loadStory, close: closeStory } = story;
  /** The button a story was opened from, and the place "Start listening" starts at. */
  const storyFrom = useRef<{ button: HTMLElement; surah: number; ayah: number } | null>(null);

  const play = useCallback(
    (n: number, ayah = 1, from?: HTMLElement) => {
      // Someone who plays meanwhile wants to listen: a story still loading never opens over it.
      closeStory();
      if (!latest.current.open)
        opener.current =
          from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      // Still inside the tap: this is what lets the one element play now and, later, by itself.
      latest.current.prime();
      latest.current.pause();
      setRequest({ surah: n, ayah, play: true });
    },
    [closeStory],
  );

  useEffect(() => {
    const asked = surahFromSearch(window.location.search);
    if (asked !== null) setRequest({ surah: asked, ayah: 1, play: false });
  }, []);

  const exit = () => {
    ambient.close();
    // A reload after leaving the player should show the page, not open it again.
    if (window.location.search)
      window.history.replaceState(window.history.state, '', window.location.pathname);
    requestAnimationFrame(() => {
      const target = opener.current?.isConnected
        ? opener.current
        : document.querySelector<HTMLElement>(`[data-play="${surah.number}"]`);
      target?.focus({ preventScroll: opener.current !== null });
    });
  };

  const showToast = useToast();
  const openStory = useCallback(
    (n: number, button: HTMLElement, ayah = 1) => {
      storyFrom.current = { button, surah: n, ayah };
      setAnnouncement(fill(t.storyLoading, { surah: byNumber.get(n)?.name ?? '' }));
      void loadStory(n).then((went) => {
        if (went === 'dropped') return;
        setAnnouncement('');
        if (went === 'failed') showToast({ message: t.storyError });
      });
    },
    [byNumber, loadStory, showToast, t],
  );
  const leaveStory = () => {
    const button = storyFrom.current?.button;
    closeStory();
    requestAnimationFrame(() => button?.focus({ preventScroll: true }));
  };
  const listenAfterStory = () => {
    const from = storyFrom.current;
    if (from) play(from.surah, from.ayah, from.button);
  };

  const queued = useMemo(() => new Set(upNext.state.queue), [upNext.state.queue]);
  const toggleQueue = useCallback(
    (n: number) => {
      const name = byNumber.get(n)?.name ?? '';
      const added = queued.has(n);
      if (added) upNext.remove(n);
      else upNext.add(n);
      setAnnouncement(fill(added ? t.announceRemoved : t.announceAdded, { surah: name }));
    },
    [byNumber, queued, upNext.add, upNext.remove, t],
  );
  const chapters = useMemo(
    (): SearchChapter[] => data.surahs.map((s) => ({ ...s, arabic: s.nameArabic })),
    [data.surahs],
  );

  const playSet = (set: readonly number[]) => {
    const first = set[0];
    if (first === undefined) return;
    upNext.startSet(set);
    play(first);
  };
  const { queue } = upNext.state;
  const playQueue = () => {
    const first = queue[0];
    if (first === undefined) return;
    upNext.remove(first);
    play(first);
  };

  // Continue only once there is something to continue: past the first ayah, and not to the end.
  const heard = upNext.heard && upNext.heard.ayah > 1 ? upNext.heard : null;
  const feature = byNumber.get(heard?.surah ?? data.suggested) ?? surah;
  const featurePainting = data.cards[feature.image] ?? null;
  const surahImage = data.images[surah.image] ?? data.images[0];

  return (
    <div className={`${styles.body} ${surahNameFont.variable}`} data-queue={queue.length > 0 || undefined}>
      <AmbientFeature
        t={t}
        surah={feature}
        painting={featurePainting}
        heard={heard}
        ready={upNext.ready}
        onPlay={play}
        storyLoading={story.loading === feature.number}
        onStory={openStory}
      />
      <AmbientPlaylists
        t={t}
        shelves={data.shelves.map((shelf) => ({
          ...shelf,
          surahs: shelf.surahs.flatMap((n) => byNumber.get(n) ?? []),
        }))}
        onPlay={playSet}
      />
      <AmbientSurahs
        surahs={data.surahs}
        t={t}
        queued={queued}
        onPlay={play}
        onQueue={toggleQueue}
        storyLoading={story.loading}
        onStory={openStory}
      />
      {queue.length > 0 ? (
        <AmbientQueueBar
          t={t}
          count={queue.length}
          seconds={totalSeconds(queue.map((n) => byNumber.get(n)?.seconds))}
          onOpen={() => setQueueOpen(true)}
          onPlay={playQueue}
        />
      ) : null}
      <AmbientQueueSheet
        t={player}
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        upNext={upNext}
        nameOf={(n) => byNumber.get(n)?.name ?? ''}
      />
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {story.shown ? (
        <AmbientStory
          t={player}
          story={story.shown}
          startLabel={t.storyStart}
          onStart={listenAfterStory}
          onClose={leaveStory}
        />
      ) : null}
      {ambient.open && surahImage ? (
        <AmbientPlayer
          t={player}
          ambient={ambient}
          surah={surah}
          story={null}
          image={surahImage}
          scenes={data.scenes}
          dayScenes={data.dayScenes}
          verses={verses}
          versesFailed={pages.failed}
          onRetryVerses={() => void pages.ensureLoaded(ambient.ayah)}
          prefs={prefs}
          onPrefs={updatePrefs}
          reciters={data.reciters}
          calmReciterIds={data.calmReciterIds}
          reciterId={reciterId}
          bookmarks={bookmarks}
          onBookmark={toggleBookmark}
          upNext={upNext}
          revelationOrder={data.revelationOrder}
          chapters={chapters}
          onPlaySurah={play}
          onExit={exit}
        />
      ) : null}
    </div>
  );
}
