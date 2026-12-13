'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type AmbientLoop, afterSurah, type SleepOption } from './ambient.ts';
import { type Speed, useRecitation } from './use-recitation.ts';
import { useSleepTimer } from './use-sleep-timer.ts';

interface Options {
  surah: { number: number; versesCount: number };
  reciterId: number;
  ensureLoaded(ayah: number): Promise<boolean>;
  /** Seconds of silence after each ayah (Customise); 0 is off. */
  restSeconds: number;
}

export type Ambient = ReturnType<typeof useAmbient>;

/**
 * Everything ambient mode keeps while it is open, with its own player (D-094): the ayah on screen,
 * loop, speed and the sleep timer. It knows nothing of the page it opens over, so any page can host
 * it; the surah may change under it and the same audio element carries on (D-167).
 */
export function useAmbient({ surah, reciterId, ensureLoaded, restSeconds }: Options) {
  const [open, setOpen] = useState(false);
  const [ayah, setAyah] = useState(1);
  // Set once the surah is over: whether the next one may follow, or sleep stopped it here.
  const [ended, setEnded] = useState<'next' | 'stop' | null>(null);
  const [loop, setLoopState] = useState<AmbientLoop>('off');
  const openRef = useRef(open);
  openRef.current = open;

  const onEnded = () => {
    if (!openRef.current) return;
    const then = afterSurah(sleepRef.current, loop);
    if (then === 'repeat') {
      // The last ayah can end with the file, before the per-ayah repeat sees its edge.
      recitation.playAgain(`${surah.number}:${loop === 'ayah' ? surah.versesCount : 1}`);
      return;
    }
    sleep.surahEnded();
    setEnded(then);
  };
  const recitation = useRecitation({
    surah: surah.number,
    reciterId,
    ensureLoaded,
    // The player itself shows the failure with a Try again: a toast would sit under the dialog.
    onError: () => undefined,
    onEnded,
    restSeconds,
  });

  const active = recitation.state === 'playing' || recitation.state === 'loading';
  const sleep = useSleepTimer({
    playing: active,
    ayahLeftMs: recitation.ayahLeftMs,
    setVolume: recitation.setVolume,
    stop: recitation.pauseBetweenAyahs,
  });
  const sleepRef = useRef<SleepOption>(0);
  sleepRef.current = sleep.option;

  const heardKey = recitation.state === 'off' ? null : (recitation.current?.verseKey ?? null);
  // A key from the surah just left must not name an ayah of this one.
  const heard = heardKey?.startsWith(`${surah.number}:`) ? Number(heardKey.split(':')[1]) : null;
  useEffect(() => {
    // Only the ayah: clearing "ended" here as well could land after the surah's end and undo it.
    if (open && heard !== null) setAyah(heard);
  }, [open, heard]);
  const shown = recitation.state === 'playing' ? (heard ?? ayah) : ayah;

  /** Opens at an ayah and starts reciting it. Call it from the tap itself. */
  const start = useCallback(
    (from: number) => {
      recitation.prime();
      setLoopState('off');
      recitation.setRepeat('off');
      setAyah(from);
      setEnded(null);
      setOpen(true);
      void ensureLoaded(from);
      void recitation.playFrom(`${surah.number}:${from}`);
    },
    [recitation, ensureLoaded, surah.number],
  );

  /** Opens at an ayah without a sound, for a link that should wait for a tap. */
  const prepare = useCallback(
    (from: number) => {
      setAyah(from);
      setEnded(null);
      setOpen(true);
      void ensureLoaded(from);
    },
    [ensureLoaded],
  );

  /** Closes, and says where it was, so the page can carry on from there. */
  const close = useCallback(() => {
    const at = { ayah: heard ?? ayah, playing: active };
    sleep.choose(0);
    recitation.stop();
    recitation.setRepeat('off');
    recitation.setSpeed(1);
    setLoopState('off');
    setOpen(false);
    setEnded(null);
    return at;
  }, [heard, ayah, active, sleep.choose, recitation]);

  const goTo = useCallback(
    (ayah: number) => {
      setEnded(null);
      const next = Math.min(surah.versesCount, Math.max(1, ayah));
      if (next === shown) return;
      setAyah(next);
      sleep.restartFinish();
      void ensureLoaded(next);
      if (active) void recitation.playFrom(`${surah.number}:${next}`);
    },
    [shown, surah, active, sleep.restartFinish, ensureLoaded, recitation],
  );
  const step = useCallback((dir: 1 | -1) => goTo(shown + dir), [goTo, shown]);

  const toggle = useCallback(() => {
    // After the end there is nothing to resume: the surah starts again.
    const key = `${surah.number}:${ended ? 1 : shown}`;
    setEnded(null);
    if (active) recitation.pause();
    else if (recitation.state === 'paused' && !ended && heard === shown) recitation.toggle(key);
    else void recitation.playFrom(key);
  }, [surah.number, ended, shown, active, heard, recitation]);

  const setLoop = useCallback(
    (next: AmbientLoop) => {
      setLoopState(next);
      recitation.setRepeat(next === 'ayah' ? 'verse' : 'off');
    },
    [recitation.setRepeat],
  );

  return {
    open,
    ayah: shown,
    /** The verse key being recited right now, or null. */
    playingKey: recitation.state === 'playing' ? heardKey : null,
    playing: active,
    loading: recitation.state === 'loading',
    failed: recitation.state === 'error',
    /** Nothing will sound until a tap: the browser asked for one, or nothing has been played yet. */
    waiting: recitation.blocked || (open && recitation.state === 'off'),
    ended,
    loop,
    speed: recitation.speed,
    sleep,
    start,
    prepare,
    /** Call inside the tap that leads to `start`, when `start` itself has to wait for a render. */
    prime: recitation.prime,
    close,
    step,
    goTo,
    secondsFrom: recitation.secondsFrom,
    toggle,
    pause: recitation.pause,
    setLoop,
    setSpeed: recitation.setSpeed as (speed: Speed) => void,
  };
}
