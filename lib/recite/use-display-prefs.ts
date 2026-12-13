'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PREFS } from '../progress/local-store.ts';
import { useProgress } from '../progress/ProgressProvider.tsx';
import type { ReaderPrefs } from '../progress/types.ts';

/**
 * The Quran page's display settings (theme, sizes, word by word), shared with every reciting screen. Like
 * the reader, the theme and sizes live on <html> while the screen is up, and leave with it.
 */
export function useDisplayPrefs() {
  const progress = useProgress();
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    void progress.getPrefs().then((saved) => {
      if (!live) return;
      setPrefs(saved);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [progress]);

  const updatePrefs = useCallback(
    (patch: Partial<ReaderPrefs>) => {
      setPrefs((was) => ({ ...was, ...patch }));
      void progress.setPrefs(patch).then(setPrefs);
    },
    [progress],
  );

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    if (prefs.theme === 'night') root.setAttribute('data-reader-theme', 'night');
    else root.removeAttribute('data-reader-theme');
    root.style.setProperty('--reader-ar-size', `${prefs.arabicSize}px`);
    root.style.setProperty('--reader-tr-size', `${prefs.translationSize}px`);
  }, [loaded, prefs.theme, prefs.arabicSize, prefs.translationSize]);

  useEffect(
    () => () => {
      const root = document.documentElement;
      root.removeAttribute('data-reader-theme');
      root.style.removeProperty('--reader-ar-size');
      root.style.removeProperty('--reader-tr-size');
    },
    [],
  );

  return { prefs, updatePrefs };
}
