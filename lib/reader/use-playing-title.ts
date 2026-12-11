'use client';

import { useEffect, useRef } from 'react';
import { fill } from '../text/template.ts';

interface PlayingTitleOptions {
  active: boolean;
  surah: string;
  verseKey: string | null;
  template: string;
}

/**
 * Updates `document.title` while recitation is playing (`▶ {surah} {key} · The Revelation`)
 * and restores the original title on pause, stop, or unmount (D-132).
 */
export function usePlayingTitle({ active, surah, verseKey, template }: PlayingTitleOptions) {
  const originalTitle = useRef<string | null>(null);

  useEffect(() => {
    if (active && verseKey) {
      if (originalTitle.current === null) {
        originalTitle.current = document.title;
      }
      document.title = fill(template, { surah, key: verseKey });
    } else if (originalTitle.current !== null) {
      document.title = originalTitle.current;
      originalTitle.current = null;
    }
  }, [active, surah, verseKey, template]);

  useEffect(() => {
    return () => {
      if (originalTitle.current !== null) {
        document.title = originalTitle.current;
        originalTitle.current = null;
      }
    };
  }, []);
}
