'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { Popover } from '@/components/ui/Popover';
import { Skeleton } from '@/components/ui/Skeleton';
import { focusAfterRemove } from '@/lib/profile/bookmarks';
import { journalEntries, journalSurahs } from '@/lib/profile/journal';
import type { JournalImage } from '@/lib/profile/load-journal-images';
import { nextUnread } from '@/lib/profile/overview';
import { useJournal } from '@/lib/profile/use-journal';
import type { Note } from '@/lib/progress/types';
import { noteHref, readerHref } from '@/lib/quran/route-params';
import { parseVerseKey } from '@/lib/quran/verse-key';
import { fill } from '@/lib/text/template';
import { starPath } from '@/lib/ui/star';
import styles from './JournalTab.module.css';

interface JournalCopy {
  heading: string;
  filterAria: string;
  filterAll: string;
  newButton: string;
  moreAria: string;
  menuOpen: string;
  menuDelete: string;
  deleteFailed: string;
  meta: string;
  emptyText: string;
  emptyAction: string;
}

interface JournalTabProps {
  copy: JournalCopy;
  /** Surah number to its English name. */
  names: Record<number, string>;
  dateLocale: string;
  /** Surahs in revelation order: "New reflection" opens the next unread one. */
  order: readonly number[];
  /** Surah number to its picture; a surah without one gets no thumbnail. */
  images: Record<number, JournalImage>;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

const SKELETON_SLOTS = ['one', 'two', 'three'];
const STAR = starPath(12, 12, 10);
// The pen the board draws inside the empty state's star.
const STAR_PEN = 'M9 15l5.5-5.5 1.5 1.5L10.5 16.5 8.6 17z';

function JournalStar() {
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
      <path d={STAR_PEN} />
    </svg>
  );
}

function JournalSkeleton() {
  return (
    <div className={styles.list} aria-hidden="true">
      {SKELETON_SLOTS.map((slot) => (
        <Skeleton key={slot} className={styles.skeleton} />
      ))}
    </div>
  );
}

/** The Journal tab (board §9): every reflection newest first, filterable by surah, each deletable from its menu. */
export function JournalTab({ copy, names, dateLocale, order, images, loadingLabel, error }: JournalTabProps) {
  const { state, retry, remove } = useJournal();
  const [filter, setFilter] = useState<'all' | number>('all');
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  // Where focus goes once an entry is deleted: the next entry's text, or the heading when none is left.
  const [focusTarget, setFocusTarget] = useState<{ key: string | null } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  // The deleted entry took its menu and the focused Delete with it, so focus moves on rather than falling to the page.
  useEffect(() => {
    if (!focusTarget) return;
    const next = focusTarget.key
      ? listRef.current?.querySelector<HTMLElement>(`[data-note-open="${CSS.escape(focusTarget.key)}"]`)
      : null;
    (next ?? headingRef.current)?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  if (state.status === 'loading') {
    return (
      <div role="status" aria-busy="true">
        <span className="visually-hidden">{loadingLabel}</span>
        <JournalSkeleton />
      </div>
    );
  }
  if (state.status === 'error') {
    return <ErrorState title={error.title} body={error.body} retryLabel={error.retry} onRetry={retry} />;
  }

  const surahs = journalSurahs(state.notes);
  // A deleted note can empty the surah the reader was filtering by.
  const active = filter !== 'all' && surahs.includes(filter) ? filter : 'all';
  const entries = journalEntries(state.notes, active);
  const name = (surah: number) => names[surah] ?? '';
  const newHref = readerHref(nextUnread(state.readSurahs, order) ?? 1);

  async function handleDelete(key: string, button: HTMLElement) {
    if (deletingKey !== null) return;
    const after = focusAfterRemove(
      entries.map((note) => note.key),
      key,
    );
    setDeletingKey(key);
    const gone = await remove(key);
    setDeletingKey(null);
    // Closed either way: on a failure the error line under the entry must not sit behind the menu.
    const menu = button.closest<HTMLElement>('[popover]');
    if (menu?.isConnected && menu.matches(':popover-open')) menu.hidePopover();
    setFailedKey(gone ? null : key);
    if (gone) setFocusTarget({ key: after });
  }

  function entry(note: Note) {
    const range = parseVerseKey(note.key);
    if (!range) return null;
    const surah = name(range.surah);
    const image = images[range.surah];
    return (
      <li key={note.key} className={styles.item}>
        <article className={styles.entry} aria-label={`${surah} ${note.key}`}>
          {image ? (
            <picture>
              {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
              <img
                src={image.src}
                alt=""
                aria-hidden="true"
                className={styles.thumb}
                loading="lazy"
                decoding="async"
              />
            </picture>
          ) : null}
          <div className={styles.body}>
            <div className={styles.head}>
              <h3 className={styles.surah}>{surah}</h3>
              <Popover
                label={fill(copy.moreAria, { surah })}
                triggerClassName={styles.more}
                trigger={<Icon name="more" size={16} />}
              >
                <div className={styles.menu}>
                  <Link href={noteHref(range.surah, range.from)} className={styles.menuItem}>
                    {copy.menuOpen}
                  </Link>
                  <button
                    type="button"
                    className={styles.menuItem}
                    aria-disabled={deletingKey === note.key || undefined}
                    aria-busy={deletingKey === note.key || undefined}
                    onClick={(event) => handleDelete(note.key, event.currentTarget)}
                  >
                    {copy.menuDelete}
                  </button>
                </div>
              </Popover>
            </div>
            <p className={styles.text} dir="auto">
              <Link
                href={noteHref(range.surah, range.from)}
                className={styles.textLink}
                data-note-open={note.key}
                dir="auto"
              >
                {note.text}
              </Link>
            </p>
            <span className={styles.meta}>
              {fill(copy.meta, {
                key: note.key,
                date: new Date(note.updatedAt).toLocaleDateString(dateLocale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }),
              })}
            </span>
            {failedKey === note.key ? (
              <p role="alert" className={styles.failed}>
                {copy.deleteFailed}
              </p>
            ) : null}
          </div>
        </article>
      </li>
    );
  }

  return (
    <>
      <div className={styles.bar}>
        <h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
          {copy.heading}
        </h2>
        <div className={styles.actions}>
          {surahs.length > 0 ? (
            <label className={styles.filter}>
              <span>{active === 'all' ? copy.filterAll : name(active)}</span>
              <Icon name="down" size={12} />
              <select
                className={styles.select}
                aria-label={copy.filterAria}
                value={active}
                onChange={(event) =>
                  setFilter(event.target.value === 'all' ? 'all' : Number(event.target.value))
                }
              >
                <option value="all">{copy.filterAll}</option>
                {surahs.map((surah) => (
                  <option key={surah} value={surah}>
                    {name(surah)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <Button size="sm" href={newHref}>
            {copy.newButton}
          </Button>
        </div>
      </div>
      {entries.length === 0 ? (
        <EmptyState
          title={copy.emptyText}
          icon={<JournalStar />}
          action={<Button href={newHref}>{copy.emptyAction}</Button>}
        />
      ) : (
        <ol ref={listRef} className={styles.list}>
          {entries.map(entry)}
        </ol>
      )}
    </>
  );
}
