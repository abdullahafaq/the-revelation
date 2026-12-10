'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { Popover } from '@/components/ui/Popover';
import { Skeleton } from '@/components/ui/Skeleton';
import { journalEntries, journalSurahs } from '@/lib/profile/journal';
import { useJournal } from '@/lib/profile/use-journal';
import type { Note } from '@/lib/progress/types';
import { noteHref } from '@/lib/quran/route-params';
import { parseVerseKey } from '@/lib/quran/verse-key';
import { fill } from '@/lib/text/template';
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
}

interface JournalTabProps {
  copy: JournalCopy;
  /** Surah number to its English name. */
  names: Record<number, string>;
  dateLocale: string;
  /** Where "New reflection" goes: the reader, where reflections are written. */
  newHref: string;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

const SKELETON_SLOTS = ['one', 'two', 'three'];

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
export function JournalTab({ copy, names, dateLocale, newHref, loadingLabel, error }: JournalTabProps) {
  const { state, retry, remove } = useJournal();
  const [filter, setFilter] = useState<'all' | number>('all');
  const [failedKey, setFailedKey] = useState<string | null>(null);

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

  async function handleDelete(key: string) {
    setFailedKey((await remove(key)) ? null : key);
  }

  function entry(note: Note) {
    const range = parseVerseKey(note.key);
    if (!range) return null;
    const surah = name(range.surah);
    return (
      <li key={note.key} className={styles.item}>
        <article className={styles.entry} aria-label={`${surah} ${note.key}`}>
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
                <button type="button" className={styles.menuItem} onClick={() => handleDelete(note.key)}>
                  {copy.menuDelete}
                </button>
              </div>
            </Popover>
          </div>
          <p className={styles.text}>
            <Link href={noteHref(range.surah, range.from)} className={styles.textLink}>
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
        </article>
      </li>
    );
  }

  return (
    <>
      <div className={styles.bar}>
        <h2 className={styles.heading}>{copy.heading}</h2>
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
        <EmptyState title={copy.emptyText} />
      ) : (
        <ol className={styles.list}>{entries.map(entry)}</ol>
      )}
    </>
  );
}
