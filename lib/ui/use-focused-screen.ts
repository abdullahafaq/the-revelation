'use client';

import { useEffect } from 'react';

const AWAY = 'data-reader-away';

/**
 * Sends the phone's nav and tab bar away while a full-screen tool is open, with the same mark on <html>
 * the surah reader uses. Wide screens keep the nav: it covers nothing there.
 */
export function useFocusedScreen() {
  useEffect(() => {
    const root = document.documentElement;
    const narrow = window.matchMedia('(max-width: 743px)');
    const apply = () => root.toggleAttribute(AWAY, narrow.matches);
    apply();
    narrow.addEventListener('change', apply);
    return () => {
      narrow.removeEventListener('change', apply);
      root.removeAttribute(AWAY);
    };
  }, []);
}
