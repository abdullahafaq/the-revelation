'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchChapterAudio } from '../audio/chapter-audio.ts';
import { type ClipState, createAyahClip } from './ayah-clip.ts';
import type { StoryAyah } from './types.ts';

interface Options {
  reciterId: number;
  onError(): void;
}

/**
 * The story's recitation: one <audio> playing a passage out of its surah's recording, fetched on
 * the first play only (never preloaded) so the browser streams it from where the passage starts.
 */
export function useAyahClip({ reciterId, onError }: Options) {
  const [state, setState] = useState<ClipState>({ playing: null, loading: false });
  const reciterRef = useRef(reciterId);
  reciterRef.current = reciterId;
  const errorRef = useRef(onError);
  errorRef.current = onError;
  const clipRef = useRef<ReturnType<typeof createAyahClip> | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    const media = new Audio();
    media.preload = 'none';
    const clip = createAyahClip({
      media,
      load: fetchChapterAudio,
      onChange: setState,
      onError: () => errorRef.current(),
    });
    clipRef.current = clip;
    // Frames keep the stop exact; timeupdate keeps it when frames pause in a background tab.
    const tick = () => {
      clip.tick();
    };
    media.addEventListener('timeupdate', tick);
    media.addEventListener('ended', tick);
    return () => {
      clip.stop();
      clipRef.current = null;
      media.removeEventListener('timeupdate', tick);
      media.removeEventListener('ended', tick);
      // Stop the download too, not only the sound, when the story closes.
      media.removeAttribute('src');
      media.load();
    };
  }, []);

  const sounding = state.playing !== null && !state.loading;
  useEffect(() => {
    if (!sounding) return;
    const loop = () => {
      if (clipRef.current?.tick()) frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame.current);
  }, [sounding]);

  const toggle = useCallback((ayah: StoryAyah) => clipRef.current?.toggle(ayah, reciterRef.current), []);
  const stop = useCallback(() => clipRef.current?.stop(), []);

  return useMemo(
    () => ({ playing: state.playing, loading: state.loading, toggle, stop }),
    [state, toggle, stop],
  );
}
