'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { bookmarkGroups, focusAfterRemove } from '@/lib/profile/bookmarks';
import { useBookmarks } from '@/lib/profile/use-bookmarks';
import { useVerseTexts } from '@/lib/profile/use-verse-texts';
import { parseVerseKey } from '@/lib/quran/verse-key';
import { fill } from '@/lib/text/template';
import { starPath } from '@/lib/ui/star';
import { BookmarkItem, type BookmarkItemCopy } from './BookmarkItem';
import styles from './BookmarksTab.module.css';

interface BookmarksCopy extends BookmarkItemCopy {
  heading: string;
  count: string;
  emptyText: string;
  emptyAction: string;
}

interface BookmarksTabProps {
  copy: BookmarksCopy;
  /** Surah number to its English name. */
  names: Record<number, string>;
  /** Where "Open the Quran" goes when there are no bookmarks. */
  quranHref: string;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

const SKELETON_SLOTS = ['one', 'two', 'three'];
const STAR = starPath(12, 12, 10);
// The bookmark the board draws inside the empty state's star.
const STAR_BOOKMARK = 'M9.5 7.5h5v9l-2.5-1.8-2.5 1.8z';

function BookmarkStar() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="80"
      height="80"
      viewBox="0 0 24 24"
      className={styles.star}
    >
      <path d={STAR} />
      <path d={STAR_BOOKMARK} />
    </svg>
  );
}

/** Where focus goes once a card is removed: a card's Open link, or the heading when none are left. */
type FocusTarget = { key: string | null };

/** The Bookmarks tab (board §10): bookmarks grouped by surah, text loaded only for cards near the screen. */
export function BookmarksTab({ copy, names, quranHref, loadingLabel, error }: BookmarksTabProps) {
  const { state, retry, remove } = useBookmarks();
  const { track, textOf } = useVerseTexts();
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // After a removal the card is gone, so focus moves on rather than falling to the page.
  useEffect(() => {
    if (!focusTarget) return;
    const open = focusTarget.key
      ? gridRef.current?.querySelector<HTMLElement>(`[data-bookmark-open="${CSS.escape(focusTarget.key)}"]`)
      : null;
    (open ?? headingRef.current)?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  const heading = (
    <h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
      {copy.heading}
    </h2>
  );

  if (state.status === 'loading') {
    return (
      <>
        {heading}
        <div role="status" aria-busy="true">
          <span className="visually-hidden">{loadingLabel}</span>
          <div className={styles.grid} aria-hidden="true">
            {SKELETON_SLOTS.map((slot) => (
              <Skeleton key={slot} className={styles.skeleton} />
            ))}
          </div>
        </div>
      </>
    );
  }
  if (state.status === 'error') {
    return (
      <>
        {heading}
        <ErrorState title={error.title} body={error.body} retryLabel={error.retry} onRetry={retry} />
      </>
    );
  }

  const groups = bookmarkGroups(state.keys);
  const order = groups.flatMap((group) => group.keys);

  async function handleRemove(key: string) {
    setFailedKey(null);
    setFocusTarget({ key: focusAfterRemove(order, key) });
    if (!(await remove(key))) setFailedKey(key);
  }

  if (groups.length === 0) {
    return (
      <>
        {heading}
        <EmptyState
          title={copy.emptyText}
          icon={<BookmarkStar />}
          action={<Button href={quranHref}>{copy.emptyAction}</Button>}
        />
      </>
    );
  }

  return (
    <>
      {heading}
      <div ref={gridRef} className={styles.grid}>
        {groups.map((group) => {
          const name = names[group.surah] ?? '';
          return (
            <article key={group.surah} className={styles.card} aria-label={name}>
              {group.keys.length > 1 ? (
                <h3 className={styles.surah}>
                  {name} <span className={styles.count}>{fill(copy.count, { n: group.keys.length })}</span>
                </h3>
              ) : null}
              <ul className={styles.items}>
                {group.keys.map((key) => {
                  const range = parseVerseKey(key);
                  return range ? (
                    <BookmarkItem
                      key={key}
                      verseKey={key}
                      range={range}
                      surahName={name}
                      text={textOf(key)}
                      copy={copy}
                      track={track}
                      removeFailed={failedKey === key}
                      onRemove={handleRemove}
                    />
                  ) : null;
                })}
              </ul>
            </article>
          );
        })}
      </div>
    </>
  );
}
