'use client';

import { useRouter } from 'next/navigation';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useToast } from '@/components/ui/Toast';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { closeBy, nextPos, prevPos, type StoryPos, swipeDir, timelinePct } from '@/lib/story/navigate';
import { parseStoryParams, storyParams } from '@/lib/story/params';
import type {
  StoryChip,
  StoryClipControls,
  StoryCopy,
  StoryData,
  StoryPartView,
  StoryScreen,
  StoryScreenProps,
} from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';
import { fill } from '@/lib/text/template';
import { useNarrow } from '@/lib/ui/use-narrow';
import { StoryAyah } from './StoryAyah';
import { StoryBackdrop } from './StoryBackdrop';
import { StoryEnd } from './StoryEnd';
import { StoryFinal } from './StoryFinal';
import { StoryFooter } from './StoryFooter';
import { StoryMap } from './StoryMap';
import { StoryOpener } from './StoryOpener';
import styles from './StoryPage.module.css';
import { StoryPassage } from './StoryPassage';
import { StoryStep } from './StoryStep';
import { StoryTopBar } from './StoryTopBar';

const START: StoryPos = { part: 1, idx: 0 };

interface ScreenViewProps extends StoryScreenProps<StoryScreen['kind']> {
  parts: readonly StoryPartView[];
  firstSurah: StoryChip;
  clip: StoryClipControls;
  onPart(part: number): void;
  drawnFrom: number;
  onDrawn(stop: number): void;
}

/** One screen of the story, drawn by the component for its kind. */
function ScreenView({ parts, firstSurah, clip, onPart, drawnFrom, onDrawn, ...props }: ScreenViewProps) {
  const { screen, t } = props;
  switch (screen.kind) {
    case 'open':
      return <StoryOpener {...props} screen={screen} />;
    case 'ayah':
      return <StoryAyah {...props} screen={screen} clip={clip} />;
    case 'map':
      return <StoryMap {...props} screen={screen} clip={clip} drawnFrom={drawnFrom} onDrawn={onDrawn} />;
    case 'end':
      return <StoryEnd {...props} screen={screen} />;
    case 'final':
      return (
        <StoryFinal
          {...props}
          screen={screen}
          parts={parts}
          firstSurah={firstSurah}
          clip={clip}
          onPart={onPart}
        />
      );
    case 'step': {
      const passage = screen.ayah ? <StoryPassage ayah={screen.ayah} clip={clip} t={t} /> : null;
      return <StoryStep {...props} screen={screen} ayah={passage} />;
    }
  }
}

interface StoryPageProps {
  data: StoryData;
  t: StoryCopy;
}

/**
 * The story's client island: six parts, each a run of screens over its painting. The server renders
 * part 1's opener; the place in `?part=&step=` is applied before the first paint after hydration and
 * rewritten in place on every move, so the cached page stays one entry. ←/→ and a swipe move,
 * Escape and Close go back to where the reader came from (or to the Journey).
 */
export function StoryPage({ data, t }: StoryPageProps) {
  const router = useRouter();
  const narrow = useNarrow();
  const toast = useToast();
  const store = useProgress();
  const [savedReciter, setSavedReciter] = useState<number | null>(null);
  const { reciters } = data;
  const reciterId =
    savedReciter !== null && reciters.shownIds.includes(savedReciter) ? savedReciter : reciters.defaultId;
  const clip = useAyahClip({ reciterId, onError: () => toast({ message: t.surah.playerError }) });
  const stopClip = clip.stop;
  const rootRef = useRef<HTMLElement>(null);
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);
  const routeDrawn = useRef(-1);
  const onDrawn = useCallback((stop: number) => {
    routeDrawn.current = stop;
  }, []);
  const [pos, setPos] = useState<StoryPos>(START);
  const [placed, setPlaced] = useState(false);
  const { parts } = data;
  const counts = useMemo(() => parts.map((p) => p.screens.length), [parts]);
  const marks = useMemo(() => parts.map((p) => p.stage.mark), [parts]);

  useLayoutEffect(() => {
    setPos(parseStoryParams(window.location.search, counts));
    setPlaced(true);
  }, [counts]);

  useEffect(() => {
    let live = true;
    void store.getPrefs().then((prefs) => {
      if (live) setSavedReciter(prefs.reciterId);
    });
    return () => {
      live = false;
    };
  }, [store]);

  // The stage takes focus on arrival and after each move, so the keys keep working, unless the
  // reader's focus is already inside it (on Next, say).
  // biome-ignore lint/correctness/useExhaustiveDependencies: pos is the trigger (each move), not a value read here.
  useEffect(() => {
    if (!placed) return;
    const root = rootRef.current;
    if (root && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  }, [placed, pos]);

  // Every move stops the recitation, as leaving the story does (the hook's unmount).
  const go = useCallback(
    (to: StoryPos | null) => {
      if (!to) return;
      stopClip();
      setPos(to);
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${storyParams(to)}`);
    },
    [stopClip],
  );
  const next = () => go(nextPos(pos, counts));
  const back = () => go(prevPos(pos, counts));

  const closeGoesBack = () =>
    closeBy({
      referrer: document.referrer,
      origin: window.location.origin,
      historyLength: window.history.length,
      documentUrl: performance.getEntriesByType('navigation')[0]?.name ?? '',
      pathname: window.location.pathname,
    }) === 'back';
  const onClose = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!closeGoesBack()) return;
    event.preventDefault();
    router.back();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowRight') next();
    else if (event.key === 'ArrowLeft') back();
    else if (event.key === 'Escape') {
      if (closeGoesBack()) router.back();
      else router.push(HIDDEN_PAGES.journey);
    } else return;
    event.preventDefault();
  };

  // Touch and pen only: a mouse dragging across a panel is selecting its text.
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    swipeFrom.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const from = swipeFrom.current;
    swipeFrom.current = null;
    if (!from) return;
    const dir = swipeDir(event.clientX - from.x, event.clientY - from.y);
    if (dir === 1) next();
    else if (dir === -1) back();
  };
  const onPointerCancel = () => {
    swipeFrom.current = null;
  };

  // parseStoryParams clamps, so the place always names a real part and screen.
  const part = parts[pos.part - 1] ?? parts[0];
  const screen = part?.screens[pos.idx];
  if (!part || !screen) return null;
  const total = parts.length;
  const count = part.screens.length;
  const values = { n: part.part, parts: total, title: part.title };

  return (
    <section
      ref={rootRef}
      className={styles.story}
      data-daylight={part.stage.daylight}
      tabIndex={-1}
      aria-label={fill(t.story.ariaPart, values)}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <p className="visually-hidden" aria-live="polite">
        {fill(t.story.liveRegionPart, { ...values, i: pos.idx + 1, total: count })}
      </p>
      <StoryBackdrop parts={parts} part={part.part} kind={screen.kind} placed={placed} />
      <StoryTopBar part={part} total={total} t={t} closeHref={HIDDEN_PAGES.journey} onClose={onClose} />
      <div className={styles.stage} data-kind={screen.kind} data-story-stage="">
        <ScreenView
          key={`${pos.part}-${pos.idx}`}
          parts={parts}
          firstSurah={data.firstSurah}
          onPart={(n) => go({ part: n, idx: 0 })}
          part={part}
          screen={screen}
          total={total}
          t={t}
          narrow={narrow}
          clip={clip}
          drawnFrom={routeDrawn.current}
          onDrawn={onDrawn}
        />
      </div>
      <StoryFooter
        parts={parts}
        part={part}
        idx={pos.idx}
        kind={screen.kind}
        pct={timelinePct(pos, marks, count, screen.kind === 'final')}
        atStart={prevPos(pos, counts) === null}
        t={t}
        onBack={back}
        onNext={next}
        onPart={(n) => go({ part: n, idx: 0 })}
      />
    </section>
  );
}
