'use client';

import { useEffect, useRef } from 'react';

interface MediaSessionOptions {
  active: boolean;
  title: string;
  artist: string;
  artworkSrc: string;
  playing: boolean;
  onPlay(): void;
  onPause(): void;
  onPrevious(): void;
  onNext(): void;
}

const ACTIONS: readonly MediaSessionAction[] = ['play', 'pause', 'previoustrack', 'nexttrack'];

/**
 * Publishes Media Session metadata and lock-screen / headphone transport handlers while
 * ambient mode is open, and clears them cleanly on exit.
 */
export function useMediaSession(options: MediaSessionOptions) {
  const { active, title, artist, artworkSrc, playing, onPlay, onPause, onPrevious, onNext } = options;
  const callbacks = useRef({ onPlay, onPause, onPrevious, onNext });
  callbacks.current = { onPlay, onPause, onPrevious, onNext };

  useEffect(() => {
    if (!active || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const src = new URL(artworkSrc, window.location.origin).href;
    try {
      session.metadata = new MediaMetadata({
        title,
        artist,
        artwork: [{ src, type: 'image/webp' }],
      });
    } catch {
      // Some browsers reject MediaMetadata construction in restricted contexts.
    }
    session.playbackState = playing ? 'playing' : 'paused';
  }, [active, title, artist, artworkSrc, playing]);

  useEffect(() => {
    if (!active || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this platform.
      }
    };

    setHandler('play', () => callbacks.current.onPlay());
    setHandler('pause', () => callbacks.current.onPause());
    setHandler('previoustrack', () => callbacks.current.onPrevious());
    setHandler('nexttrack', () => callbacks.current.onNext());

    return () => {
      session.metadata = null;
      session.playbackState = 'none';
      for (const action of ACTIONS) setHandler(action, null);
    };
  }, [active]);
}
