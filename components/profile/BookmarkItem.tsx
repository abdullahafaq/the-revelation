'use client';

import { useCallback, useId } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { verseClamp } from '@/lib/profile/bookmarks';
import type { VerseTextState } from '@/lib/profile/verse-text-loader';
import { readerHref } from '@/lib/quran/route-params';
import type { VerseRange } from '@/lib/quran/verse-key';
import { fill } from '@/lib/text/template';
import styles from './BookmarkItem.module.css';

export interface BookmarkItemCopy {
  ref: string;
  openLink: string;
  removeAria: string;
  textFallback: string;
  removeFailed: string;
}

interface BookmarkItemProps {
  verseKey: string;
  range: VerseRange;
  surahName: string;
  text: VerseTextState;
  copy: BookmarkItemCopy;
  /** Watches the card so its text loads once it nears the screen; returns the cleanup. */
  track: (key: string, card: Element) => () => void;
  removeFailed: boolean;
  onRemove: (key: string) => void;
  /** Opens Save to a folder; absent without Quran ID. */
  onFile?: ((key: string) => void) | undefined;
  fileAria?: string;
}

function classes(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

function VerseLines({ text }: { text: Extract<VerseTextState, { status: 'ready' }> }) {
  const clamp = verseClamp(text.arabic, text.translation);
  return (
    <>
      <p
        lang="ar"
        dir="rtl"
        translate="no"
        className={classes(
          styles.arabic,
          'notranslate',
          clamp.arabicWide && styles.clampWide,
          clamp.arabicNarrow && styles.clampNarrow,
        )}
      >
        {text.arabic}
      </p>
      <p
        translate="no"
        className={classes(
          styles.translation,
          'notranslate',
          clamp.translationWide && styles.clampWide,
          clamp.translationNarrow && styles.clampNarrow,
        )}
      >
        {text.translation}
      </p>
    </>
  );
}

function VerseSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <Skeleton className={styles.skeletonArabic} />
      <Skeleton shape="text" className={styles.skeletonLine} />
      <Skeleton shape="text" className={styles.skeletonLineShort} />
    </div>
  );
}

/** One bookmarked ayah (board §10): its reference, remove, the Arabic and translation once near the screen, and Open. */
export function BookmarkItem({
  verseKey,
  range,
  surahName,
  text,
  copy,
  track,
  removeFailed,
  onRemove,
  onFile,
  fileAria = '',
}: BookmarkItemProps) {
  const refId = useId();
  const watch = useCallback(
    (card: HTMLLIElement | null) => (card ? track(verseKey, card) : undefined),
    [track, verseKey],
  );

  return (
    <li ref={watch} className={styles.item}>
      <div className={styles.head}>
        <span id={refId} className={styles.ref}>
          {fill(copy.ref, { surah: surahName, key: verseKey })}
        </span>
        {onFile ? (
          <button
            type="button"
            className={styles.remove}
            aria-label={fill(fileAria, { key: verseKey })}
            onClick={() => onFile(verseKey)}
          >
            <Icon name="folder" size={15} />
          </button>
        ) : null}
        <button
          type="button"
          className={styles.remove}
          aria-label={fill(copy.removeAria, { key: verseKey })}
          onClick={() => onRemove(verseKey)}
        >
          <Icon name="bookmark" size={15} filled />
        </button>
      </div>
      {text.status === 'ready' ? (
        <VerseLines text={text} />
      ) : text.status === 'failed' ? (
        <p className={styles.fallback}>{copy.textFallback}</p>
      ) : (
        <VerseSkeleton />
      )}
      <Button
        variant="link"
        href={readerHref(range.surah, range.from)}
        className={styles.open}
        aria-describedby={refId}
        data-bookmark-open={verseKey}
      >
        {copy.openLink}
      </Button>
      {removeFailed ? (
        <p role="alert" className={styles.failed}>
          {copy.removeFailed}
        </p>
      ) : null}
    </li>
  );
}
