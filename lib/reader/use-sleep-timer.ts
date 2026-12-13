'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SLEEP_FADE_MS, type SleepOption, sleepFinish, sleepTimerVolume } from './ambient.ts';

const TICK_MS = 250;
/** Finer once the last ayah is finishing, so it stops in the gap and not in the next ayah. */
const FINISH_TICK_MS = 60;

interface Options {
  playing: boolean;
  /** Real milliseconds until the ayah being recited ends, or null when that isn't known. */
  ayahLeftMs(): number | null;
  setVolume(level: number): void;
  /** Stops between two ayahs. */
  stop(): void;
}

/**
 * The sleep timer. When the minutes run out, the ayah being recited finishes while its sound fades,
 * and only then does it stop, so no word is cut (D-167). This fade is the only change ever made to
 * recitation audio (D-093); any pause, cancel or exit puts the volume back to full.
 */
export function useSleepTimer({ playing, ayahLeftMs, setVolume, stop }: Options) {
  const [option, setOption] = useState<SleepOption>(0);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [leftMs, setLeftMs] = useState(0);
  const [finishing, setFinishing] = useState(false);
  /** Counts the times the timer itself stopped the recitation, so the player can say so. */
  const [ended, setEnded] = useState(0);
  const finish = useRef<{ fadeMs: number; lastLeftMs: number } | null>(null);

  const choose = useCallback(
    (next: SleepOption) => {
      const ms = typeof next === 'number' ? next * 60_000 : 0;
      finish.current = null;
      setFinishing(false);
      setOption(next);
      setEndAt(ms > 0 ? Date.now() + ms : null);
      setLeftMs(ms);
      setVolume(1);
    },
    [setVolume],
  );

  useEffect(() => {
    if (endAt === null || finishing) return;
    const tick = () => {
      const left = Math.max(0, endAt - Date.now());
      setLeftMs(left);
      if (left <= 0) setFinishing(true);
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [endAt, finishing]);

  useEffect(() => {
    if (!finishing) return;
    // Nothing is sounding, so there is nothing to let finish.
    if (!playing) {
      choose(0);
      return;
    }
    const began = Date.now();
    const done = () => {
      stop();
      choose(0);
      setEnded((n) => n + 1);
    };
    const tick = () => {
      const left = ayahLeftMs();
      if (left === null) {
        // No timings to find the ayah's end by: fade to silence first, then stop.
        const fade = SLEEP_FADE_MS - (Date.now() - began);
        setVolume(sleepTimerVolume(fade));
        if (fade <= 0) done();
        return;
      }
      finish.current ??= { fadeMs: Math.min(SLEEP_FADE_MS, left), lastLeftMs: left };
      const step = sleepFinish(left, finish.current.lastLeftMs, finish.current.fadeMs);
      if (step.done) {
        done();
        return;
      }
      finish.current.lastLeftMs = left;
      setVolume(step.volume);
    };
    const id = window.setInterval(tick, FINISH_TICK_MS);
    return () => {
      window.clearInterval(id);
      setVolume(1);
    };
  }, [finishing, playing, ayahLeftMs, setVolume, stop, choose]);

  /** The listener moved to another ayah while one was finishing: let that one finish instead. */
  const restartFinish = useCallback(() => {
    finish.current = null;
    setVolume(1);
  }, [setVolume]);

  /** "End of surah" has done its work once the surah is over. */
  const surahEnded = useCallback(() => {
    if (option !== 'surah') return;
    choose(0);
    setEnded((n) => n + 1);
  }, [option, choose]);

  return { option, running: option !== 0, leftMs, ended, choose, restartFinish, surahEnded };
}
