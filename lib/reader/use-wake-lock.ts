'use client';

import { useEffect } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release(): Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

/**
 * Holds a Screen Wake Lock while `active` is true (ambient mode open and playing).
 * Releases on pause or exit, re-acquires when the tab returns to visibility, and
 * silently does nothing where the API isn't supported.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const nav = navigator as Navigator & NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquire = async () => {
      try {
        const lock = await nav.wakeLock?.request('screen');
        if (!lock) return;
        if (cancelled) {
          void lock.release().catch(() => undefined);
          return;
        }
        sentinel = lock;
      } catch {
        // Unsupported, low battery, or tab hidden: fail quietly.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void sentinel?.release().catch(() => undefined);
        sentinel = null;
      } else if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release().catch(() => undefined);
      sentinel = null;
    };
  }, [active]);
}
