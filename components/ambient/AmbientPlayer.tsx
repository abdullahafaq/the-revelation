'use client';

import { type FocusEvent, type PointerEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { ShareVerseImageDialog } from '@/components/reader/ShareVerseImageDialog';
import { Icon } from '@/components/ui/Icon';
import { ShortcutsDialog } from '@/components/ui/ShortcutsDialog';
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
import type { AmbientCopy, ReaderData, AmbientScene as Scene, SurahLink } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { useFullscreen } from '@/lib/reader/use-fullscreen';
import { useIdle } from '@/lib/reader/use-idle';
import { useMediaSession } from '@/lib/reader/use-media-session';
import { useNow } from '@/lib/reader/use-now';
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import { fill } from '@/lib/text/template';
import { AmbientControls } from './AmbientControls';
import { AmbientCustomise } from './AmbientCustomise';
import { AmbientEndCard } from './AmbientEndCard';
import { AmbientInfo } from './AmbientInfo';
import styles from './AmbientPlayer.module.css';
import { AmbientPrompt } from './AmbientPrompt';
import { AmbientScene } from './AmbientScene';
import { AmbientTopBar } from './AmbientTopBar';
import { AmbientVerse } from './AmbientVerse';

interface AmbientPlayerProps {
  t: AmbientCopy;
  /** The state and the one audio element, from `useAmbient`. */
  ambient: Ambient;
  surah: Pick<ReaderData['surah'], 'number' | 'name' | 'versesCount'>;
  story: Pick<ReaderData['story'], 'line' | 'behind'>;
  image: ReaderData['image'];
  scenes: readonly Scene[];
  dayScenes: Record<DayPart, string>;
  verses: readonly Verse[];
  prefs: ReaderPrefs;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  reciters: readonly Reciter[];
  calmReciterIds: readonly number[];
  reciterId: number;
  bookmarks: ReadonlySet<string>;
  onBookmark(key: string): void;
  nextSurah: SurahLink | null;
  onContinueNext(surah: SurahLink): void;
  onExit(): void;
}

type Panel = 'customise' | 'info';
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
  const { t, ambient, surah, prefs, onPrefs, scenes, verses, nextSurah, onContinueNext, onExit } = props;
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
  const { idle, wake, hide } = useIdle(
    keyboardIn ||
      panel !== null ||
      overlay !== null ||
      ambient.ended !== null ||
      ambient.failed ||
      ambient.blocked,
  );
  const fullscreen = useFullscreen();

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
    if (ambient.ended !== 'next') return;
    if (!nextSurah) {
      setAnnouncement(s.ambientEndAnnounce);
      return;
    }
    setAnnouncement(fill(s.ambientNextAnnounce, { surah: nextSurah.name }));
    const timer = window.setTimeout(() => onContinueNext(nextSurah), NEXT_SURAH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [ambient.ended, nextSurah, onContinueNext, s]);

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

  /** Escape (or a phone's back gesture) closes one thing at a time. */
  const back = () => {
    if (panel) setPanel(null);
    else exit();
  };

  const onKey = (event: KeyboardEvent) => {
    // The share and shortcuts windows sit above ambient and keep their own keys, the one that closes them included.
    if (overlay || event.defaultPrevented) return;
    wake();
    if (event.key === 'Escape') {
      event.preventDefault();
      escapedAt.current = performance.now();
      back();
      return;
    }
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
          <AmbientScene image={image} backdrop={prefs.ambientBackdrop} shade={dim.shade} />
        ) : null}

        <AmbientTopBar
          t={s}
          sleep={ambient.sleep}
          clock={prefs.ambientClock}
          hidden={idle}
          onExit={exit}
          onFocus={onFocus}
          onBlur={onBlur}
        />

        <div className={styles.stage}>
          {ambient.ended ? (
            <AmbientEndCard
              t={s}
              surahName={surah.name}
              asleep={ambient.ended === 'stop'}
              next={nextSurah}
              onNext={onContinueNext}
              onExit={exit}
            />
          ) : (
            <AmbientVerse
              verse={verse}
              before={prefs.ambientAround ? (verses[at - 1] ?? null) : null}
              after={prefs.ambientAround && at >= 0 ? (verses[at + 1] ?? null) : null}
              showTranslation={prefs.ambientTranslation}
              arabicSize={prefs.arabicSize}
              translationSize={prefs.translationSize}
              opacity={dim.text}
              label={fill(s.ayahAria, { surah: surah.name, n: ambient.ayah })}
              loadingText={s.ambientLoading}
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
              prompt={<AmbientPrompt t={t} ambient={ambient} />}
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
            onClose={() => setPanel(null)}
            panelRef={panelRef}
          />
        ) : null}

        <span className="visually-hidden" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </dialog>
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
