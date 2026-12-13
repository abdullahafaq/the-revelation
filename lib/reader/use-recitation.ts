'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { type AudioChannelHandle, openAudioChannel } from '../audio/audio-channel.ts';
import { fetchChapterAudio } from '../audio/chapter-audio.ts';
import { adjacentVerse, ayahStopMs, type Located, locate, seekMs } from '../audio/timing.ts';
import type { ChapterAudio } from '../qf/types.ts';
import { createLoop, evaluateLoopBoundary, type LoopConfig, type LoopRepeat } from './loop.ts';

export type RecitationState = 'off' | 'loading' | 'playing' | 'paused' | 'error';
export type Repeat = 'off' | 'verse';

/** Progress moves in half-percent steps, so the player re-renders a few times a verse, not 60/s. */
const PROGRESS_STEP = 200;

/** The board's speed cycle: 1 → 1.25 → 1.5 → 0.75 → 1. */
export const SPEEDS = [1, 1.25, 1.5, 0.75] as const;
export type Speed = (typeof SPEEDS)[number];

/** A pause this soon after an ayah starts goes back to its first word. */
const JUST_ENTERED_MS = 600;

/** The browser wants a tap before it plays sound (autoplay rules), as opposed to a real failure. */
function isRefusal(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotAllowedError';
}

interface Options {
  surah: number;
  reciterId: number;
  /** Called before a seek past the verses on screen, so the highlight has a row to land on. */
  ensureLoaded(ayah: number): Promise<boolean>;
  onError(): void;
  /** Called when the recitation reaches the end of the surah audio file naturally. */
  onEnded?: () => void;
  /** Seconds of silence to leave after each ayah; 0 or absent plays straight on. */
  restSeconds?: number;
}

/** Past an ayah's end by more than this (a busy or hidden page), a pause could fall inside a word: skip it. */
const REST_LATE_MS = 200;

/**
 * The whole-surah recitation: fetched from our /api/audio route on the first play only (audio is
 * never preloaded), played from one <audio>, with the verse and word under the playhead found by
 * binary search each frame. Verses without word timings report `word: null` (verse-level glow).
 */
export function useRecitation({
  surah,
  reciterId,
  ensureLoaded,
  onError,
  onEnded,
  restSeconds = 0,
}: Options) {
  const [state, setState] = useState<RecitationState>('off');
  const [current, setCurrent] = useState<Located | null>(null);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeedState] = useState<Speed>(1);
  const [repeat, setRepeat] = useState<Repeat>('off');
  const [loop, setLoopState] = useState<LoopConfig | null>(null);
  // False when QF's timings belong to another cut of the recording (D-033): the audio still plays,
  // but nothing on the page claims to follow it.
  const [synced, setSynced] = useState(true);
  // True when the browser refused to start sound without a tap; the next play clears it.
  const [blocked, setBlocked] = useState(false);

  const element = useRef<HTMLAudioElement | null>(null);
  const timings = useRef<{ reciterId: number; surah: number; audio: ChapterAudio } | null>(null);
  const frame = useRef(0);
  const currentRef = useRef<Located | null>(null);
  const repeatRef = useRef<Repeat>('off');
  repeatRef.current = repeat;
  const loopRef = useRef<LoopConfig | null>(null);
  loopRef.current = loop;
  const surahRef = useRef(surah);
  surahRef.current = surah;
  const ensureRef = useRef(ensureLoaded);
  ensureRef.current = ensureLoaded;
  const errorRef = useRef(onError);
  errorRef.current = onError;
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;
  // Bumped by every play, pause and stop: an async play that finds it changed has been overtaken.
  const generation = useRef(0);
  const restRef = useRef(restSeconds);
  restRef.current = restSeconds;
  // The play this silence belongs to: anything that plays, pauses or stops ends it (see generation).
  const restingRun = useRef<number | null>(null);
  /** The ayah whose silence has been given, so playing on from its end doesn't pause there again. */
  const restedAfter = useRef<string | null>(null);
  /** What to do after a silence: play on, or play from an ayah. Set below, once both exist. */
  const afterRest = useRef<(from: string | null) => void>(() => undefined);
  const channelId = useId();
  const channelRef = useRef<AudioChannelHandle | null>(null);

  const audioElement = useCallback((): HTMLAudioElement => {
    if (!element.current) {
      const el = new Audio();
      el.preload = 'none';
      element.current = el;
    }
    return element.current;
  }, []);

  /** Keeps quiet for the chosen seconds, still "playing" as far as the page is concerned, then goes on. */
  const rest = useCallback((from: string | null) => {
    cancelAnimationFrame(frame.current);
    const run = ++generation.current;
    restingRun.current = run;
    setState('playing');
    window.setTimeout(() => {
      if (run === generation.current) afterRest.current(from);
    }, restRef.current * 1000);
  }, []);

  const tick = useCallback(() => {
    const el = element.current;
    const audio = timings.current?.audio;
    if (!el || !audio) return;
    const ms = el.currentTime * 1000;
    const verse = currentRef.current
      ? audio.verses.find((v) => v.key === currentRef.current?.verseKey)
      : undefined;
    const activeLoop = loopRef.current;
    const again = repeatRef.current === 'verse';
    if (restRef.current > 0 && audio.timingsMatchFile && verse && !activeLoop) {
      const end = ayahStopMs(audio, verse.key);
      const last = verse === audio.verses.at(-1);
      if (end !== null && ms >= end && restedAfter.current !== verse.key && (again || !last)) {
        restedAfter.current = verse.key;
        if (ms - end <= REST_LATE_MS) {
          el.pause();
          rest(again ? verse.key : null);
          return;
        }
      }
    }
    if (activeLoop) {
      const endVerse = audio.verses.find((v) => v.key === `${surahRef.current}:${activeLoop.endAyah}`);
      const startVerse = audio.verses.find((v) => v.key === `${surahRef.current}:${activeLoop.startAyah}`);
      if (endVerse && startVerse) {
        const decision = evaluateLoopBoundary(activeLoop, ms, endVerse.toMs);
        if (decision.action === 'seek-start') {
          loopRef.current = decision.nextLoop;
          setLoopState(decision.nextLoop);
          el.currentTime = startVerse.fromMs / 1000;
          const located = locate(audio, startVerse.fromMs);
          if (located) {
            currentRef.current = located;
            setCurrent(located);
          }
          frame.current = requestAnimationFrame(tick);
          return;
        }
        if (decision.action === 'finish') {
          loopRef.current = null;
          setLoopState(null);
          el.pause();
          cancelAnimationFrame(frame.current);
          setState('paused');
          return;
        }
      }
    }
    if (!activeLoop && again && verse && ms >= verse.toMs) {
      el.currentTime = verse.fromMs / 1000;
    } else {
      const found = locate(audio, ms);
      const was = currentRef.current;
      if (found && (found.verseKey !== was?.verseKey || found.word !== was?.word)) {
        currentRef.current = found;
        setCurrent(found);
        if (found.verseKey !== was?.verseKey) {
          void ensureRef.current(Number(found.verseKey.split(':')[1]) + 1);
        }
      }
    }
    const ratio = audio.durationMs > 0 ? Math.min(1, ms / audio.durationMs) : 0;
    const stepped = Math.round(ratio * PROGRESS_STEP) / PROGRESS_STEP;
    setProgress((was) => (was === stepped ? was : stepped));
    frame.current = requestAnimationFrame(tick);
  }, [rest]);

  const startLoop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(tick);
  }, [tick]);

  const load = useCallback(async (): Promise<ChapterAudio | null> => {
    const known = timings.current;
    if (known?.reciterId === reciterId && known.surah === surah) return known.audio;
    try {
      const data = await fetchChapterAudio(reciterId, surah);
      timings.current = { reciterId, surah, audio: data };
      return data;
    } catch {
      return null;
    }
  }, [reciterId, surah]);

  const playFrom = useCallback(
    async (verseKey: string) => {
      const run = ++generation.current;
      restedAfter.current = null;
      setState('loading');
      setBlocked(false);
      const audio = await load();
      if (run !== generation.current) return;
      if (!audio) {
        setState('error');
        errorRef.current();
        return;
      }
      setSynced(audio.timingsMatchFile);
      const el = audioElement();
      if (el.src !== audio.url) el.src = audio.url;
      el.playbackRate = speed;
      const at = seekMs(audio, verseKey) ?? 0;
      el.currentTime = at / 1000;
      const ayah = Number(verseKey.split(':')[1]);
      void ensureRef.current(ayah);
      currentRef.current = locate(audio, at);
      setCurrent(currentRef.current);
      try {
        await el.play();
        if (run !== generation.current) {
          el.pause();
          return;
        }
        setState('playing');
        channelRef.current?.notifyPlaying();
        startLoop();
      } catch (error) {
        if (run !== generation.current) return;
        if (isRefusal(error)) {
          setBlocked(true);
          setState('paused');
          return;
        }
        setState('error');
        errorRef.current();
      }
    },
    [audioElement, load, speed, startLoop],
  );

  const pause = useCallback(() => {
    generation.current++;
    element.current?.pause();
    cancelAnimationFrame(frame.current);
    setState((s) => (s === 'playing' || s === 'loading' ? 'paused' : s));
  }, []);

  const resume = useCallback(async () => {
    const el = element.current;
    if (!el?.src) return;
    const run = ++generation.current;
    try {
      await el.play();
      if (run !== generation.current) {
        el.pause();
        return;
      }
      setBlocked(false);
      setState('playing');
      channelRef.current?.notifyPlaying();
      startLoop();
    } catch {
      setState('error');
      errorRef.current();
    }
  }, [startLoop]);

  afterRest.current = (from) => {
    if (from === null) void resume();
    else void playFrom(from);
  };

  /** Starts again from an ayah once the surah is over, after the chosen silence. */
  const playAgain = useCallback(
    (verseKey: string) => {
      if (restRef.current > 0) rest(verseKey);
      else void playFrom(verseKey);
    },
    [rest, playFrom],
  );

  /** Plays from the start, pauses, or resumes, as the Listen button and space bar do. */
  const toggle = useCallback(
    (fromKey: string) => {
      if (state === 'playing' || state === 'loading') pause();
      else if (state === 'paused' && element.current?.src) void resume();
      else void playFrom(currentRef.current?.verseKey ?? fromKey);
    },
    [state, pause, resume, playFrom],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const audio = timings.current?.audio;
      const from = currentRef.current?.verseKey;
      if (!audio || !from) return;
      const next = adjacentVerse(audio, from, dir);
      if (next) void playFrom(next);
    },
    [playFrom],
  );

  /** Adjusts the audio element's volume directly (used only by the ambient sleep-timer fade). */
  const setVolume = useCallback((level: number) => {
    const el = element.current;
    if (!el) return;
    el.volume = Math.min(1, Math.max(0, level));
  }, []);

  /**
   * Real milliseconds until the ayah under the playhead ends, at the current speed; null when that
   * isn't known (nothing loaded, or timings from another cut of the recording).
   */
  const ayahLeftMs = useCallback((): number | null => {
    const el = element.current;
    const audio = timings.current?.audio;
    if (!el || !audio?.timingsMatchFile) return null;
    if (restingRun.current === generation.current) return 0;
    const ms = el.currentTime * 1000;
    const key = locate(audio, ms)?.verseKey;
    const end = key ? ayahStopMs(audio, key) : null;
    return end === null ? null : Math.max(0, end - ms) / (el.playbackRate || 1);
  }, []);

  /** Seconds of recording from the start of an ayah to the end of the surah; null when not known. */
  const secondsFrom = useCallback((verseKey: string): number | null => {
    const audio = timings.current?.audio;
    const from = audio?.timingsMatchFile ? seekMs(audio, verseKey) : null;
    const end = audio?.verses.at(-1)?.toMs;
    return from === null || end === undefined ? null : Math.round((end - from) / 1000);
  }, []);

  /** Pauses; if the playhead has only just entered an ayah, it goes back to that ayah's first word. */
  const pauseBetweenAyahs = useCallback(() => {
    pause();
    const el = element.current;
    const audio = timings.current?.audio;
    if (!el || !audio) return;
    const ms = el.currentTime * 1000;
    const key = locate(audio, ms)?.verseKey;
    const from = key ? seekMs(audio, key) : null;
    if (from !== null && ms - from < JUST_ENTERED_MS) el.currentTime = from / 1000;
  }, [pause]);

  /**
   * Call inside a tap: iOS lets an element start by itself later only once a tap has used it, and
   * our own play() comes after a request for the recording, which is too late to count.
   */
  const prime = useCallback(() => {
    const el = audioElement();
    if (!el.src) el.load();
  }, [audioElement]);

  const stop = useCallback(() => {
    generation.current++;
    const el = element.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    cancelAnimationFrame(frame.current);
    currentRef.current = null;
    loopRef.current = null;
    setLoopState(null);
    setCurrent(null);
    setProgress(0);
    setBlocked(false);
    setState('off');
  }, []);

  const setSpeed = useCallback((next: Speed) => {
    if (element.current) element.current.playbackRate = next;
    setSpeedState(next);
  }, []);

  const cycleSpeed = useCallback(
    () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1),
    [setSpeed, speed],
  );

  // A new reciter picks up where the old one was, at the same verse.
  const lastReciter = useRef(reciterId);
  useEffect(() => {
    if (lastReciter.current === reciterId) return;
    lastReciter.current = reciterId;
    const at = currentRef.current?.verseKey;
    if (state === 'playing' && at) void playFrom(at);
    else if (state !== 'off') stop();
  }, [reciterId, state, playFrom, stop]);

  useEffect(() => {
    const el = audioElement();
    const ended = () => {
      cancelAnimationFrame(frame.current);
      setState('paused');
      endedRef.current?.();
    };
    el.addEventListener('ended', ended);
    return () => {
      el.removeEventListener('ended', ended);
      el.pause();
      // Stop the download too, not only the sound, when the reader leaves.
      el.removeAttribute('src');
      el.load();
      cancelAnimationFrame(frame.current);
    };
  }, [audioElement]);

  useEffect(() => {
    const channel = openAudioChannel(channelId, pause);
    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [channelId, pause]);

  const toggleRepeat = useCallback(() => setRepeat((r) => (r === 'off' ? 'verse' : 'off')), []);

  const startRangeLoop = useCallback(
    (startAyah: number, endAyah: number, repeatCount: LoopRepeat, maxAyah: number) => {
      const next = createLoop(startAyah, endAyah, repeatCount, maxAyah);
      loopRef.current = next;
      setLoopState(next);
      void playFrom(`${surahRef.current}:${next.startAyah}`);
    },
    [playFrom],
  );

  const clearLoop = useCallback(() => {
    loopRef.current = null;
    setLoopState(null);
  }, []);

  // Changing surah always clears any active loop.
  useEffect(() => {
    void surah;
    loopRef.current = null;
    setLoopState(null);
  }, [surah]);

  return useMemo(
    () => ({
      state,
      current,
      progress,
      speed,
      repeat,
      loop,
      synced,
      blocked,
      playFrom,
      toggle,
      pause,
      step,
      stop,
      setVolume,
      ayahLeftMs,
      secondsFrom,
      playAgain,
      pauseBetweenAyahs,
      prime,
      setSpeed,
      cycleSpeed,
      setRepeat,
      toggleRepeat,
      startRangeLoop,
      clearLoop,
    }),
    [
      state,
      current,
      progress,
      speed,
      repeat,
      loop,
      synced,
      blocked,
      playFrom,
      toggle,
      pause,
      step,
      stop,
      setVolume,
      ayahLeftMs,
      secondsFrom,
      playAgain,
      pauseBetweenAyahs,
      prime,
      setSpeed,
      cycleSpeed,
      toggleRepeat,
      startRangeLoop,
      clearLoop,
    ],
  );
}
