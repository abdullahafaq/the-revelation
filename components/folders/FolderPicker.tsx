'use client';

import { type FormEvent, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { FOLDER_NAME_MAX } from '@/lib/progress/note-limits';
import { type Folder, FoldersNeedConsent, type QuranIdStore } from '@/lib/progress/quran-id-store';
import { fill } from '@/lib/text/template';
import styles from './FolderPicker.module.css';

export interface FolderCopy {
  pickerTitle: string;
  pickerSub: string;
  done: string;
  count: string;
  countOne: string;
  none: string;
  newPlaceholder: string;
  create: string;
  createAria: string;
  loadFailed: string;
  saveFailed: string;
  retry: string;
  needsConsent: string;
  signInAgain: string;
}

type Load =
  | { status: 'loading' }
  | { status: 'consent' }
  | { status: 'error' }
  | { status: 'ready'; folders: Folder[]; member: Set<string> };

interface FolderPickerProps {
  store: QuranIdStore;
  /** The ayah being filed; null keeps the dialog closed. */
  verseKey: string | null;
  copy: FolderCopy;
  onClose: (verseKey: string) => void;
}

export function folderCount(copy: { count: string; countOne: string }, n: number): string {
  return n === 1 ? copy.countOne : fill(copy.count, { n });
}

/** Where "Sign in again" lands: back on this page once Quran ID has asked for the new permission. */
export function signInAgainHref(): string {
  if (typeof window === 'undefined') return '/api/auth/login';
  const here = `${window.location.pathname}${window.location.search}`;
  return `/api/auth/login?next=${encodeURIComponent(here)}`;
}

/**
 * "Save to a folder" (D-109): the reader's quran.com collections as rows to tick, and a field to make
 * a new one with this ayah in it. A centred palette like Search, so it reads as the same family.
 */
export function FolderPicker({ store, verseKey, copy, onClose }: FolderPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [attempt, setAttempt] = useState(0);
  const titleId = useId();
  const open = verseKey !== null;
  // The key the dialog was opened for, kept while it animates closed.
  const shownKey = useRef(verseKey);
  if (verseKey) shownKey.current = verseKey;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the load on retry.
  useEffect(() => {
    if (!verseKey) return;
    let current = true;
    setLoad({ status: 'loading' });
    setFailed(false);
    setName('');
    store.getFolders(verseKey).then(
      ({ folders, member }) => {
        if (current) setLoad({ status: 'ready', folders, member: new Set(member) });
      },
      (error) => {
        if (current) setLoad({ status: error instanceof FoldersNeedConsent ? 'consent' : 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [store, verseKey, attempt]);

  const close = useCallback(() => {
    if (shownKey.current) onClose(shownKey.current);
  }, [onClose]);

  const settle = useCallback((id: string, member: string[] | null, countDelta: number) => {
    setBusy((now) => {
      const next = new Set(now);
      next.delete(id);
      return next;
    });
    setLoad((now) => {
      if (now.status !== 'ready') return now;
      if (!member) return now;
      const folders = now.folders.map((folder) =>
        folder.id === id ? { ...folder, count: Math.max(0, folder.count + countDelta) } : folder,
      );
      return { status: 'ready', folders, member: new Set(member) };
    });
  }, []);

  async function toggle(folder: Folder) {
    if (!verseKey || load.status !== 'ready' || busy.has(folder.id)) return;
    const inside = !load.member.has(folder.id);
    setFailed(false);
    setBusy((now) => new Set(now).add(folder.id));
    // Ticked at once; QF's answer is the truth once it lands.
    setLoad({
      ...load,
      member: new Set(
        inside ? [...load.member, folder.id] : [...load.member].filter((id) => id !== folder.id),
      ),
    });
    try {
      const member = await store.setInFolder(folder.id, verseKey, inside);
      settle(folder.id, member, member.includes(folder.id) === inside ? (inside ? 1 : -1) : 0);
    } catch {
      setFailed(true);
      settle(folder.id, [...load.member], 0);
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!verseKey || !trimmed || load.status !== 'ready' || busy.has('new')) return;
    setFailed(false);
    setBusy((now) => new Set(now).add('new'));
    try {
      const folder = await store.createFolder(trimmed);
      const member = await store.setInFolder(folder.id, verseKey, true);
      setName('');
      setLoad((now) =>
        now.status === 'ready'
          ? {
              status: 'ready',
              folders: [...now.folders, { ...folder, count: folder.count + 1 }].sort((a, b) =>
                a.name.localeCompare(b.name),
              ),
              member: new Set(member),
            }
          : now,
      );
    } catch {
      setFailed(true);
    } finally {
      setBusy((now) => {
        const next = new Set(now);
        next.delete('new');
        return next;
      });
    }
  }

  const key = shownKey.current ?? '';

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes through the native cancel event; the click only dismisses on the backdrop.
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {open ? (
        <div className={styles.panel}>
          <header className={styles.header}>
            <span className={styles.badge} aria-hidden="true">
              <Icon name="folder" size={18} />
            </span>
            <div className={styles.titles}>
              <h2 id={titleId} className={styles.title}>
                {fill(copy.pickerTitle, { key })}
              </h2>
              <p className={styles.sub}>{copy.pickerSub}</p>
            </div>
            <button type="button" className={styles.done} onClick={close}>
              {copy.done}
            </button>
          </header>

          <div className={styles.list}>
            {load.status === 'loading' ? (
              <div className={styles.skeletons} aria-busy="true">
                <Skeleton className={styles.skeletonRow} />
                <Skeleton className={styles.skeletonRow} />
                <Skeleton className={styles.skeletonRow} />
              </div>
            ) : load.status === 'consent' ? (
              <div className={styles.message}>
                <p>{copy.needsConsent}</p>
                <a className={styles.action} href={signInAgainHref()}>
                  {copy.signInAgain}
                </a>
              </div>
            ) : load.status === 'error' ? (
              <div className={styles.message}>
                <p>{copy.loadFailed}</p>
                <button type="button" className={styles.action} onClick={() => setAttempt((n) => n + 1)}>
                  {copy.retry}
                </button>
              </div>
            ) : load.folders.length === 0 ? (
              <p className={styles.none}>{copy.none}</p>
            ) : (
              <ul className={styles.rows}>
                {load.folders.map((folder) => {
                  const on = load.member.has(folder.id);
                  return (
                    <li key={folder.id}>
                      {/* biome-ignore lint/a11y/useSemanticElements: the whole row is one 56px target, with its own tick. */}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-busy={busy.has(folder.id) || undefined}
                        className={styles.row}
                        data-on={on || undefined}
                        onClick={() => toggle(folder)}
                      >
                        <span className={styles.rowIcon} aria-hidden="true">
                          <Icon name="folder" size={16} />
                        </span>
                        <span className={styles.rowText}>
                          <span className={styles.rowName}>{folder.name}</span>
                          <span className={styles.rowCount}>{folderCount(copy, folder.count)}</span>
                        </span>
                        <span className={styles.tick} aria-hidden="true">
                          {on ? <Icon name="check" size={14} /> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {failed ? (
              <p role="alert" className={styles.failed}>
                {copy.saveFailed}
              </p>
            ) : null}
          </div>

          {load.status === 'ready' ? (
            <form className={styles.footer} onSubmit={create}>
              <span className={styles.plus} aria-hidden="true">
                <Icon name="plus" size={16} />
              </span>
              <input
                ref={inputRef}
                className={styles.input}
                value={name}
                maxLength={FOLDER_NAME_MAX}
                placeholder={copy.newPlaceholder}
                aria-label={copy.newPlaceholder}
                onChange={(event) => setName(event.target.value)}
              />
              <button
                type="submit"
                className={styles.create}
                disabled={!name.trim() || busy.has('new')}
                aria-label={fill(copy.createAria, { key })}
              >
                {copy.create}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
