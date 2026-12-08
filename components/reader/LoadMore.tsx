'use client';

import { useEffect, useRef } from 'react';
import type { PagesStatus } from '@/lib/reader/use-verse-pages';
import styles from './LoadMore.module.css';
import { VerseSkeletons } from './ReaderSkeleton';

interface LoadMoreProps {
  status: PagesStatus;
  loadingLabel: string;
  errorText: string;
  retryLabel: string;
  onLoad(): unknown;
}

/** Loads the next 50 ayahs a viewport before the reader reaches the end (D-Surah-Partial). */
export function LoadMore({ status, loadingLabel, errorText, retryLabel, onLoad }: LoadMoreProps) {
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || status !== 'idle') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onLoad();
      },
      { rootMargin: '100% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [status, onLoad]);

  if (status === 'done') return null;
  if (status === 'error') {
    return (
      <div className={styles.error} role="alert">
        <span className={styles.rule} aria-hidden="true" />
        <p className={styles.text}>{errorText}</p>
        <button type="button" className={styles.retry} onClick={onLoad}>
          {retryLabel}
        </button>
      </div>
    );
  }
  return (
    <div ref={sentinel} className={styles.rest} role="status" aria-label={loadingLabel}>
      <VerseSkeletons />
    </div>
  );
}
