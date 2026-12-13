'use client';

import type { EngineEvent } from '@tilawa/core';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { initialReciteState, type ReciteSessionState, reduceReciteEvent } from '@/lib/recite/state';
import type { RecitePageData } from '@/lib/recite/types';
import { useListener, useRecitationSession } from '@/lib/recite/use-recitation-session';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { fill } from '@/lib/text/template';
import { FoundCard } from './FoundCard';
import type { DisplayCopy } from './RecitationBar';
import styles from './ReciteClient.module.css';
import { ReciteFollowView } from './ReciteFollowView';
import { ReciteContext } from './recite-context';
import { WaitReel } from './WaitReel';

const SLOW_LOCK_MS = 20_000;
/** Keep reciting opens this many ayahs from the one found: a long read, in one request. */
const FOLLOW_AYAHS = 50;

type Stage = 'start' | 'listening' | 'found' | 'follow';

interface ReciteClientProps {
  data: RecitePageData;
  displayCopy: DisplayCopy;
  /** The painted hero, rendered by the server around <ReciteHero />. */
  hero: ReactNode;
  cards: ReactNode;
}

/** /recite: recite anything, see which verse it is, then keep reciting with the surah open. */
export function ReciteClient({ data, displayCopy, hero, cards }: ReciteClientProps) {
  const { surahs, copy } = data;
  const progress = useProgress();
  const toast = useToast();
  const surahByNumber = useMemo(() => new Map(surahs.map((s) => [s.number, s])), [surahs]);

  const [stage, setStage] = useState<Stage>('start');
  const stageRef = useRef<Stage>(stage);
  stageRef.current = stage;
  const [found, setFound] = useState<{ surah: number; ayah: number } | null>(null);
  const [session, setSession] = useState<ReciteSessionState>(() => initialReciteState());
  // Events can arrive faster than renders: the ref is the truth.
  const sessionRef = useRef(session);
  const [level, setLevel] = useState(0);
  const [slow, setSlow] = useState(false);
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [announcement, setAnnouncement] = useState('');
  const foundRef = useRef<HTMLDivElement>(null);

  const show = (surah: number, ayah: number) => {
    stageRef.current = 'found';
    setFound({ surah, ayah });
    setStage('found');
    const name = surahByNumber.get(surah)?.name;
    if (name) setAnnouncement(fill(copy.foundAnnounce ?? '', { surah: name, ayah }));
  };

  const onEvent = (event: EngineEvent, take: number) => {
    const next = reduceReciteEvent(sessionRef.current, event, take);
    sessionRef.current = next;
    setSession(next);
    if (event.type !== 'position' || event.state !== 'locked') return;
    if (next.activeWord && stageRef.current === 'listening')
      show(next.activeWord.surah, next.activeWord.ayah);
  };

  const { recitation, phase, error, elapsedSeconds } = useRecitationSession({ onEvent, onLevel: setLevel });
  const { view } = useListener();

  const clear = useCallback(() => {
    sessionRef.current = initialReciteState();
    setSession(sessionRef.current);
    setFound(null);
  }, []);
  const reset = useCallback(() => {
    recitation.abandon();
    clear();
    setStage('start');
  }, [clear, recitation]);
  const start = useCallback(() => {
    // First, while the tap is fresh: iOS asks for the microphone only now (D-125).
    const started = recitation.start((tilawa) => tilawa.startFreeRecitation());
    clear();
    setStage('listening');
    void started;
  }, [clear, recitation]);
  const stop = useCallback(() => {
    void recitation.stop();
    clear();
    setStage('start');
  }, [clear, recitation]);
  const pause = useCallback(() => recitation.pause(), [recitation]);
  const resume = useCallback(() => void recitation.resume(), [recitation]);

  useEffect(() => {
    let live = true;
    progress
      .getBookmarks()
      .then((list) => {
        if (live) setBookmarks(new Set(list));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [progress]);

  useEffect(() => {
    if (stage !== 'listening' || phase !== 'listening') {
      setSlow(false);
      return;
    }
    const id = window.setTimeout(() => setSlow(true), SLOW_LOCK_MS);
    return () => window.clearTimeout(id);
  }, [phase, stage]);

  // The found verse rises into view under the hero; every other change of screen starts at the top.
  const prevStage = useRef<Stage>(stage);
  useLayoutEffect(() => {
    if (prevStage.current === stage) return;
    prevStage.current = stage;
    if (stage !== 'found') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    foundRef.current?.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' });
  }, [stage]);

  // Keyboard: Space starts, then pauses and continues; Escape stops.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (phase === 'listening' || phase === 'paused' || phase === 'loading')) {
        e.preventDefault();
        stop();
        return;
      }
      const tag = e.target instanceof HTMLElement ? e.target.tagName : '';
      if (e.key !== ' ' || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
      if (phase === 'listening') pause();
      else if (phase === 'paused') resume();
      else if (phase === 'idle') start();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pause, phase, resume, start, stop]);

  const surah = surahByNumber.get(
    (stage === 'follow' ? session.activeWord?.surah : undefined) ?? found?.surah ?? 0,
  );
  const from = found && surah?.number === found.surah ? found.ayah : 1;
  const to = surah && stage === 'follow' ? Math.min(surah.versesCount, from + FOLLOW_AYAHS - 1) : from;
  const { verses, status, retry } = useSurahVerses(found ? (surah?.number ?? null) : null, from, to);

  const toggleBookmark = async () => {
    if (!found) return;
    const key = `${found.surah}:${found.ayah}`;
    try {
      const saved = await progress.setBookmark(key, !bookmarks.has(key));
      setBookmarks((prev) => {
        const next = new Set(prev);
        if (saved) next.add(key);
        else next.delete(key);
        return next;
      });
      toast({ message: `${saved ? copy.actionBookmarked : copy.actionBookmark} · ${key}` });
    } catch {
      // Quietly ignore a storage error: the button keeps its state.
    }
  };

  const live = phase === 'listening' || phase === 'paused';
  const foundSurah = stage === 'found' && found ? surahByNumber.get(found.surah) : undefined;

  if (stage === 'follow' && live && surah) {
    return (
      <ReciteFollowView
        surah={surah}
        verses={verses}
        versesStatus={status}
        session={session}
        elapsedSeconds={elapsedSeconds}
        paused={phase === 'paused'}
        error={error}
        copy={copy}
        displayCopy={displayCopy}
        onPause={pause}
        onContinue={resume}
        onStop={stop}
        onRetryVerses={retry}
      />
    );
  }

  const places =
    stage === 'listening' && session.trackerState === 'ambiguous'
      ? session.hypotheses.map((h) => ({
          key: `${h.surah}:${h.ayah}`,
          name: surahByNumber.get(h.surah)?.name ?? String(h.surah),
          ayah: h.ayah,
          choose: () => show(h.surah, h.ayah),
        }))
      : [];

  return (
    <ReciteContext
      value={{
        copy,
        phase,
        error,
        level,
        slow: slow || session.trackerState === 'lost',
        places,
        start,
        resume,
        stop,
        reset,
      }}
    >
      {hero}
      <div className={styles.body}>
        {foundSurah && found ? (
          <div ref={foundRef}>
            <FoundCard
              surah={foundSurah}
              ayahNumber={found.ayah}
              verse={verses.find((v) => v.number === found.ayah) ?? null}
              versesError={status === 'error'}
              activeWord={
                session.activeWord?.surah === found.surah && session.activeWord.ayah === found.ayah
                  ? session.activeWord.word
                  : null
              }
              bookmarked={bookmarks.has(`${found.surah}:${found.ayah}`)}
              copy={copy}
              onKeepReciting={() => {
                if (phase === 'paused') resume();
                setStage('follow');
              }}
              onBookmark={() => void toggleBookmark()}
              onRetryVerses={retry}
              onReset={start}
            />
          </div>
        ) : phase === 'loading' && view.kind === 'download' && data.waitItems.length > 0 ? (
          <WaitReel items={data.waitItems} copy={data.waitCopy} />
        ) : (
          cards
        )}
      </div>
      <span className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </ReciteContext>
  );
}
