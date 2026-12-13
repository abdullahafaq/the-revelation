'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type AudioChannelHandle, openAudioChannel } from '../audio/audio-channel.ts';
import { fetchChapterAudio } from '../audio/chapter-audio.ts';
import { createAyahClip } from '../story/ayah-clip.ts';

type AyahAudioStatus = 'idle' | 'loading' | 'playing' | 'error';

/**
 * Plays one ayah of Quran Foundation's recitation a number of times, exactly as recorded, and says when it
 * has finished. One audio element for the whole visit: iOS lets an element it has once played on a tap
 * start again later without one.
 */
export function useAyahAudio(onDone: () => void) {
  const [status, setStatus] = useState<AyahAudioStatus>('idle');
  const done = useRef(onDone);
  done.current = onDone;
  const left = useRef(0);
  const request = useRef<{ key: string; reciterId: number } | null>(null);
  const clip = useRef<ReturnType<typeof createAyahClip> | null>(null);
  const channel = useRef<AudioChannelHandle | null>(null);

  const stop = useCallback(() => {
    left.current = 0;
    request.current = null;
    clip.current?.stop();
    setStatus('idle');
  }, []);

  const playOnce = useCallback(() => {
    const { current } = request;
    if (!current) return;
    clip.current ??= createAyahClip({
      media: new Audio(),
      load: fetchChapterAudio,
      onChange: (state) => {
        if (state.playing === null) return;
        setStatus(state.loading ? 'loading' : 'playing');
        if (!state.loading) channel.current?.notifyPlaying();
      },
      onError: () => {
        request.current = null;
        setStatus('error');
      },
    });
    // `toggle` would stop a clip that is already on; this always starts from the ayah's beginning.
    clip.current.stop();
    clip.current.toggle({ key: current.key, verses: [{ key: current.key }] } as never, current.reciterId);
  }, []);

  useEffect(() => {
    channel.current = openAudioChannel(`learn-${Math.random()}`, stop);
    return () => {
      channel.current?.close();
      clip.current?.stop();
    };
  }, [stop]);

  useEffect(() => {
    if (status !== 'playing') return;
    let frame = 0;
    const tick = () => {
      if (clip.current?.tick()) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      if (!request.current) return;
      left.current--;
      if (left.current > 0) {
        setStatus('loading');
        playOnce();
      } else {
        request.current = null;
        setStatus('idle');
        done.current();
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [status, playOnce]);

  const play = useCallback(
    (key: string, reciterId: number, times: number) => {
      request.current = { key, reciterId };
      left.current = times;
      setStatus('loading');
      playOnce();
    },
    [playOnce],
  );

  return { status, play, stop };
}
