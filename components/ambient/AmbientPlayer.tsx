'use client';

import { type FocusEvent, type PointerEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { ShareVerseImageDialog } from '@/components/reader/ShareVerseImageDialog';
import { Icon } from '@/components/ui/Icon';
import { ShortcutsDialog } from '@/components/ui/ShortcutsDialog';
import { planNext } from '@/lib/ambient/up-next';
import type { UpNextControls } from '@/lib/ambient/use-up-next';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { Reciter, Verse } from '@/lib/qf/types';
import {
  AMBIENT_LOOPS,
  AUTO_SCENE,
  ambientDim,
  ambientGesture,
  type DayPart,
  dayPart,
  NEXT_SURAH_DELAY_MS,
} from '@/lib/reader/ambient';
import { ambientKeyAction } from '@/lib/reader/keys';
import type { AmbientCopy, ReaderData, AmbientScene as Scene } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { useFullscreen } from '@/lib/reader/use-fullscreen';
import { useIdle } from '@/lib/reader/use-idle';
import { useMediaSession } from '@/lib/reader/use-media-session';
import { useNow } from '@/lib/reader/use-now';
import { useSurahStory } from '@/lib/reader/use-surah-story';
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import type { SearchChapter } from '@/lib/search/types';
import { fill } from '@/lib/text/template';
import { AmbientControls } from './AmbientControls';
import { AmbientCustomise } from './AmbientCustomise';
import { AmbientEndCard, type NextSurah } from './AmbientEndCard';
import { AmbientInfo } from './AmbientInfo';
import styles from './AmbientPlayer.module.css';
import { AmbientPrompt } from './AmbientPrompt';
import { AmbientScene } from './AmbientScene';
import { AmbientStory } from './AmbientStory';
import { AmbientTopBar } from './AmbientTopBar';
import { AmbientUpNext } from './AmbientUpNext';
import { AmbientVerse } from './AmbientVerse';

interface AmbientPlayerProps {
  t: AmbientCopy;
  /** The state and the one audio element, from `useAmbient`. */
  ambient: Ambient;
  surah: Pick<ReaderData['surah'], 'number' | 'name' | 'versesCount'>;
  /** Null when the page hasn't got it; About then asks for it. */
  story: Pick<ReaderData['story'], 'line' | 'behind'> | null;
  image: ReaderData['image'];
  scenes: readonly Scene[];
  dayScenes: Record<DayPart, string>;
  verses: readonly Verse[];
  /** The words of this surah couldn't be loaded. */
  versesFailed: boolean;
  onRetryVerses(): void;
  prefs: ReaderPrefs;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  reciters: readonly Reciter[];
  calmReciterIds: readonly number[];
  reciterId: number;
  bookmarks: ReadonlySet<string>;
  onBookmark(key: string): void;
  upNext: UpNextControls;
  revelationOrder: readonly number[];
  /** Every surah's name: search's list, null until it has loaded. */
  chapters: readonly SearchChapter[] | null;
  /** Names already on the page, for the next surah before that list is in. */
  nearby?: readonly NextSurah[];
  /** Goes on to another surah, already taken off the queue. */
  onPlaySurah(surah: number): void;
  onExit(): void;
}

type Panel = 'customise' | 'info' | 'up-next' | 'sleep' | 'go-to';
/** These stand beside the words on a computer; the two menus open over the bar instead. */
const SIDE_PANELS: readonly Panel[] = ['customise', 'info', 'up-next'];
type Window = 'share' | 'shortcuts';

const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), input:not(:disabled), [tabindex="0"]';
const CONTROL = 'button, select, input, label, a';
/** The browser's own `cancel` follows the Escape key at once; only one of the two may act. */
const SAME_ESCAPE_MS = 100;

/**
 * Ambient mode: one surah, full screen, with its painting and as little else as possible. It opens
 * as a native modal, so the page behind is inert (D-091), and takes everything it plays from
 * `useAmbient`, so the reader and /ambient share it (D-167).
 */
export function AmbientPlayer(props: AmbientPlayerProps) {
  const { t, ambient, surah, prefs, onPrefs, scenes, verses, upNext, chapters, onPlaySurah, onExit } = props;
  const s = t.surah;
  const key = `${surah.number}:${ambient.ayah}`;
  const at = verses.findIndex((v) => v.number === ambient.ayah);
  const verse = verses[at] ?? null;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const exiting = useRef(false);
  const escapedAt = useRef(Number.NEGATIVE_INFINITY);
  const touch = useRef<{ x: number; y: number; at: number } | null>(null);
  const id = useId();

  const [panel, setPanel] = useState<Panel | null>(null);
  const [overlay, setOverlay] = useState<Window | null>(null);
  const [keyboardIn, setKeyboardIn] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const story = useSurahStory();
  const [storyFailed, setStoryFailed] = useState(false);
  const storyFrom = useRef<{ button: HTMLElement; resume: boolean } | null>(null);
  // The listener pressed Cancel on the "Next" card: rest here until they choose.
  const [stayed, setStayed] = useState(false);
  const problem = ambient.failed
    ? s.playerError
    : props.versesFailed && verse === null
      ? s.ambientVersesError
      : null;
  // Rings are for the keyboard: a mouse click on a menu must not leave one behind.
  const [byKeyboard, setByKeyboard] = useState(false);
  const { idle, wake, hide } = useIdle(
    keyboardIn ||
      panel !== null ||
      overlay !== null ||
      story.shown !== null ||
      ambient.ended !== null ||
      problem !== null ||
      ambient.waiting,
  );
  const fullscreen = useFullscreen();
  const latestAmbient = useRef(ambient);
  latestAmbient.current = ambient;

  const linkTo = (n: number): NextSurah =>
    chapters?.find((c) => c.number === n) ??
    props.nearby?.find((c) => c.number === n) ?? {
      number: n,
      name: fill(s.ambientSurahNumber, { n }),
      meaning: '',
      versesCount: 0,
    };
  const plan = planNext(upNext.state, surah.number, props.revelationOrder);
  const nextSurah = plan.next === null ? null : linkTo(plan.next);
  const counting = ambient.ended === 'next' && plan.auto && !stayed && story.shown === null;
  const nextNumber = plan.next;
  const playNext = useCallback(() => {
    if (nextNumber === null) return;
    upNext.remove(nextNumber);
    // Queued after itself: the page is already on it.
    if (nextNumber === surah.number) ambient.start(1);
    else onPlaySurah(nextNumber);
  }, [nextNumber, surah.number, ambient.start, upNext.remove, onPlaySurah]);

  const autoScene = props.dayScenes[dayPart(useNow().getHours())];
  const paintingOf = (scene: string) => scenes.find((other) => other.id === scene)?.image ?? props.image;
  const autoImage = paintingOf(autoScene);
  const image = prefs.ambientScene === AUTO_SCENE ? autoImage : paintingOf(prefs.ambientScene);
  const dim = ambientDim(prefs.ambientBrightness);

  const exit = useCallback(() => {
    if (exiting.current) return;
    exiting.current = true;
    fullscreen.leave();
    onExit();
  }, [fullscreen.leave, onExit]);

  // showModal() puts ambient in the top layer and makes the page and site nav behind it inert.
  useEffect(() => {
    const dialog = dialogRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.focus();
    fullscreen.enter();
    return () => {
      if (dialog?.open) dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [fullscreen.enter]);

  useEffect(() => {
    if (ambient.ended === null) setStayed(false);
    // Listening again later starts this surah over, unless another begins first.
    else upNext.remember({ surah: surah.number, ayah: 1 });
  }, [ambient.ended, surah.number, upNext.remember]);
  useEffect(() => {
    if (!ambient.playingKey) return;
    const leftSeconds = ambient.secondsFrom(ambient.playingKey) ?? undefined;
    upNext.remember({ surah: surah.number, ayah: ambient.ayah, leftSeconds });
  }, [ambient.playingKey, ambient.secondsFrom, ambient.ayah, surah.number, upNext.remember]);

  const nextName = nextSurah?.name ?? null;
  useEffect(() => {
    if (!counting || nextName === null) return;
    setAnnouncement(fill(s.ambientNextAnnounce, { surah: nextName }));
    const timer = window.setTimeout(playNext, NEXT_SURAH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [counting, nextName, playNext, s.ambientNextAnnounce]);
  useEffect(() => {
    if (ambient.ended === 'next' && nextName === null) setAnnouncement(s.ambientEndAnnounce);
  }, [ambient.ended, nextName, s.ambientEndAnnounce]);

  useEffect(() => {
    if (ambient.sleep.ended > 0) setAnnouncement(s.ambientSleepEnded);
  }, [ambient.sleep.ended, s.ambientSleepEnded]);

  useWakeLock(ambient.playing);
  useMediaSession({
    active: true,
    title: fill(s.playerNow, { surah: surah.name, key }),
    artist: props.reciters.find((r) => r.id === props.reciterId)?.name ?? '',
    artworkSrc: image.src,
    playing: ambient.playing,
    onPlay: () => {
      if (!ambient.playing) ambient.toggle();
    },
    onPause: ambient.pause,
    onPrevious: () => ambient.step(-1),
    onNext: () => ambient.step(1),
  });

  const bookmarked = props.bookmarks.has(key);
  const toggleBookmark = () => {
    props.onBookmark(key);
    setAnnouncement(bookmarked ? t.toasts.bookmarkRemoved : fill(t.toasts.bookmarked, { key }));
  };
  const toggleFullscreen = () => (fullscreen.on ? fullscreen.leave() : fullscreen.enter());
  const togglePanel = (next: Panel) => setPanel((was) => (was === next ? null : next));
  const nextLoop = () => {
    const next = AMBIENT_LOOPS[(AMBIENT_LOOPS.indexOf(ambient.loop) + 1) % AMBIENT_LOOPS.length] ?? 'off';
    ambient.setLoop(next);
    setAnnouncement(
      { off: s.ambientLoopStatusOff, ayah: s.ambientLoopStatusAyah, surah: s.ambientLoopStatusSurah }[next],
    );
  };

  const stay = () => {
    setStayed(true);
    setAnnouncement(s.ambientNextCancelled);
  };

  // A story still loading is dropped once its panel closes or another surah begins.
  const { close: closeStory } = story;
  const infoOpen = panel === 'info';
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new surah drops it too.
  useEffect(() => {
    setStoryFailed(false);
    return closeStory;
  }, [infoOpen, surah.number, closeStory]);
  const watchStory = (button: HTMLElement) => {
    setStoryFailed(false);
    void story.open(surah.number).then((went) => {
      if (went === 'failed') setStoryFailed(true);
      if (went !== 'shown') return;
      storyFrom.current = { button, resume: latestAmbient.current.playing };
      latestAmbient.current.pause();
    });
  };
  const leaveStory = () => {
    const from = storyFrom.current;
    storyFrom.current = null;
    closeStory();
    // Back to the same ayah, sounding only if it was.
    if (from?.resume && !ambient.playing) ambient.toggle();
    requestAnimationFrame(() => from?.button.focus({ preventScroll: true }));
  };

  /** Escape (or a phone's back gesture) closes one thing at a time. */
  const back = () => {
    if (panel) setPanel(null);
    else if (counting) stay();
    else exit();
  };

  const onKey = (event: KeyboardEvent) => {
    // The share, shortcuts and story windows sit above ambient and keep their own keys, the one that closes them included.
    if (overlay || story.shown || event.defaultPrevented) return;
    wake();
    if (event.key === 'Escape') {
      event.preventDefault();
      escapedAt.current = performance.now();
      back();
      return;
    }
    if (event.key === 'Tab' || event.key.startsWith('Arrow')) setByKeyboard(true);
    if (event.key === 'Tab') {
      keepTabInside(event, dialogRef.current);
      return;
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    const action = ambientKeyAction({
      key: event.key,
      target: target && { tagName: target.tagName, isContentEditable: target.isContentEditable },
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
    });
    if (!action) return;
    event.preventDefault();
    if (action === 'toggle') ambient.toggle();
    else if (action === 'next') ambient.step(1);
    else if (action === 'prev') ambient.step(-1);
    else if (action === 'translation') onPrefs({ ambientTranslation: !prefs.ambientTranslation });
    else if (action === 'bookmark') toggleBookmark();
    else if (action === 'loop') nextLoop();
    else if (action === 'fullscreen') toggleFullscreen();
    else if (action === 'info') togglePanel('info');
    else setOverlay('shortcuts');
  };
  const latestKey = useRef(onKey);
  latestKey.current = onKey;
  useEffect(() => {
    // On the document: when a focused button goes away the keys land on <body>, not in the dialog.
    const listen = (event: KeyboardEvent) => latestKey.current(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  // Only keyboard focus holds the controls up: after a tap the button keeps focus, and they should still tuck away.
  const onFocus = (event: FocusEvent<HTMLElement>) => setKeyboardIn(event.target.matches(':focus-visible'));
  const onBlur = () => setKeyboardIn(false);

  const onPointerDown = (event: PointerEvent) => {
    setByKeyboard(false);
    const target = event.target as Element;
    const onControl = target.closest(CONTROL) !== null;
    const inPanel = panelRef.current?.contains(target) ?? false;
    touch.current = null;
    if (inPanel || onControl) {
      wake();
      return;
    }
    if (panel) {
      setPanel(null);
      return;
    }
    if (event.pointerType === 'touch')
      touch.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    else wake();
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const gesture = ambientGesture(
      event.clientX - start.x,
      event.clientY - start.y,
      event.timeStamp - start.at,
    );
    if (gesture === 'tap') (idle ? wake : hide)();
    else if (gesture) ambient.step(gesture === 'next' ? 1 : -1);
  };

  const reciter = {
    t: s,
    reciters: props.reciters,
    calmIds: props.calmReciterIds,
    value: props.reciterId,
    onChange: (reciterId: number) => onPrefs({ reciterId }),
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-label={fill(s.ambientDialogAria, { surah: surah.name })}
        tabIndex={-1}
        className={styles.overlay}
        data-bg={prefs.ambientBackground}
        data-backdrop={prefs.ambientBackdrop}
        data-idle={idle || undefined}
        data-keyboard={byKeyboard || undefined}
        data-side={(panel !== null && SIDE_PANELS.includes(panel)) || undefined}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          if (performance.now() - escapedAt.current > SAME_ESCAPE_MS) back();
        }}
        onClose={(event) => {
          // Some browsers close a dialog on a second Escape whatever `cancel` says.
          if (event.target === event.currentTarget && !event.currentTarget.open) exit();
        }}
        onPointerMove={(event) => {
          if (event.pointerType !== 'touch') wake();
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touch.current = null;
        }}
      >
        {prefs.ambientBackground === 'painting' ? (
          <AmbientScene key={image.src} image={image} backdrop={prefs.ambientBackdrop} shade={dim.shade} />
        ) : null}

        <AmbientTopBar
          t={s}
          sleep={ambient.sleep}
          clock={prefs.ambientClock}
          hidden={idle}
          onExit={exit}
          queued={upNext.state.queue.length}
          upNextId={`${id}-up-next`}
          upNextOpen={panel === 'up-next'}
          onUpNext={() => togglePanel('up-next')}
          onFocus={onFocus}
          onBlur={onBlur}
        />

        <div className={styles.stage}>
          {ambient.ended ? (
            <AmbientEndCard
              t={s}
              surahName={surah.name}
              next={nextSurah}
              counting={counting}
              reason={
                ambient.ended === 'stop'
                  ? s.ambientSleepEnded
                  : nextSurah === null
                    ? s.ambientEndSub
                    : plan.auto
                      ? null
                      : s.ambientAutoplayOffSub
              }
              onNext={playNext}
              onCancel={stay}
              onAgain={ambient.toggle}
              onExit={exit}
            />
          ) : (
            <AmbientVerse
              verse={verse}
              before={prefs.ambientAround ? (verses[at - 1] ?? null) : null}
              after={prefs.ambientAround && at >= 0 ? (verses[at + 1] ?? null) : null}
              showTranslation={prefs.ambientTranslation}
              zoom={prefs.ambientZoom}
              opacity={dim.text}
              label={fill(s.ayahAria, { surah: surah.name, n: ambient.ayah })}
              loadingText={problem === null ? s.ambientLoading : null}
              heading={
                <div className={styles.heading}>
                  <span>{surah.name}</span>
                  <button
                    type="button"
                    className={styles.info}
                    data-hidden={idle || undefined}
                    aria-expanded={panel === 'info'}
                    aria-controls={`${id}-info`}
                    aria-label={fill(s.ambientInfoAria, { surah: surah.name })}
                    onFocus={onFocus}
                    onBlur={onBlur}
                    onClick={() => togglePanel('info')}
                  >
                    <Icon name="info" size={17} />
                  </button>
                </div>
              }
              prompt={
                problem !== null || ambient.waiting ? (
                  <AmbientPrompt
                    t={t}
                    problem={problem}
                    onPlay={() => {
                      fullscreen.enter();
                      ambient.toggle();
                    }}
                    onRetry={() => {
                      if (verse === null) props.onRetryVerses();
                      if (ambient.failed) ambient.toggle();
                    }}
                    nextName={nextName}
                    onNext={playNext}
                  />
                ) : null
              }
            />
          )}
        </div>

        <AmbientControls
          t={s}
          ambient={ambient}
          surah={surah}
          hidden={idle}
          bookmarked={bookmarked}
          onBookmark={toggleBookmark}
          reciter={reciter}
          customiseId={`${id}-customise`}
          customiseOpen={panel === 'customise'}
          onCustomise={() => togglePanel('customise')}
          sleepOpen={panel === 'sleep'}
          onSleep={() => togglePanel('sleep')}
          goToOpen={panel === 'go-to'}
          onGoTo={() => togglePanel('go-to')}
          onClosePanel={() => setPanel(null)}
          menuRef={panelRef}
          onFocus={onFocus}
          onBlur={onBlur}
        />

        {panel === 'customise' ? (
          <AmbientCustomise
            id={`${id}-customise`}
            t={s}
            ambient={ambient}
            prefs={prefs}
            onPrefs={onPrefs}
            reciter={reciter}
            surahImage={props.image}
            autoImage={autoImage}
            scenes={scenes}
            fullscreen={fullscreen.supported ? { on: fullscreen.on, toggle: toggleFullscreen } : null}
            onShare={() => setOverlay('share')}
            onShortcuts={() => setOverlay('shortcuts')}
            onClose={() => setPanel(null)}
            panelRef={panelRef}
          />
        ) : panel === 'info' ? (
          <AmbientInfo
            id={`${id}-info`}
            t={t}
            surah={surah}
            story={props.story}
            ayah={ambient.ayah}
            watch={{ loading: story.loading !== null, failed: storyFailed, onOpen: watchStory }}
            onClose={() => setPanel(null)}
            panelRef={panelRef}
          />
        ) : panel === 'up-next' ? (
          <AmbientUpNext
            id={`${id}-up-next`}
            t={s}
            surah={surah}
            position={fill(s.ambientPositionAria, { n: ambient.ayah, total: surah.versesCount })}
            upNext={upNext}
            revelationOrder={props.revelationOrder}
            chapters={chapters}
            nameOf={(n) => linkTo(n).name}
            onAnnounce={setAnnouncement}
            onClose={() => setPanel(null)}
            panelRef={panelRef}
          />
        ) : null}

        <span className="visually-hidden" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </dialog>
      {story.shown ? (
        <AmbientStory
          t={t}
          story={story.shown}
          startLabel={s.ambientStoryBack}
          onStart={leaveStory}
          onClose={leaveStory}
        />
      ) : null}
      <ShareVerseImageDialog
        verse={overlay === 'share' ? verse : null}
        surahName={surah.name}
        sceneSrc={image.src}
        t={s}
        onClose={() => setOverlay(null)}
      />
      <ShortcutsDialog
        open={overlay === 'shortcuts'}
        onClose={() => setOverlay(null)}
        data={t.ambientShortcuts}
      />
    </>
  );
}

/** Tab goes round inside ambient, starting from Exit, rather than out to the browser's own controls. */
function keepTabInside(event: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const nodes = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  const first = nodes[0];
  const last = nodes.at(-1);
  if (!first || !last) return;
  const active = document.activeElement;
  if (event.shiftKey ? active === first || active === root : active === last) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}
