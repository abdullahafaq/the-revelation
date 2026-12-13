'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Full screen for the whole page, followed as it changes: the browser's own Escape leaves it without
 * telling anyone else. iPhone Safari has none, so `supported` is false there and the player simply
 * fills the window.
 */
export function useFullscreen() {
  const [on, setOn] = useState(false);
  const [supported, setSupported] = useState(false);

  const enter = useCallback(() => {
    if (!document.fullscreenEnabled || document.fullscreenElement) return;
    // Refused without a tap; the player fills the window either way.
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);
  const leave = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const read = () => setOn(document.fullscreenElement !== null);
    setSupported(document.fullscreenEnabled === true);
    read();
    document.addEventListener('fullscreenchange', read);
    return () => document.removeEventListener('fullscreenchange', read);
  }, []);

  return { on, supported, enter, leave };
}
