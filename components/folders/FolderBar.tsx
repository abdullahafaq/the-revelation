'use client';

import { type FormEvent, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { FoldersState } from '@/lib/profile/use-folders';
import { FOLDER_NAME_MAX } from '@/lib/progress/note-limits';
import type { Folder } from '@/lib/progress/quran-id-store';
import { fill } from '@/lib/text/template';
import styles from './FolderBar.module.css';
import { folderCount, signInAgainHref } from './FolderPicker';

export interface FolderBarCopy {
  all: string;
  barAria: string;
  newFolder: string;
  newPlaceholder: string;
  create: string;
  rename: string;
  renameAria: string;
  save: string;
  cancel: string;
  delete: string;
  deleteConfirm: string;
  count: string;
  countOne: string;
  needsConsent: string;
  signInAgain: string;
  loadFailed: string;
  retry: string;
  saveFailed: string;
}

interface FolderBarProps {
  state: FoldersState;
  selected: string | null;
  total: number;
  copy: FolderBarCopy;
  onSelect: (id: string | null) => void;
  onRetry: () => void;
  onCreate: (name: string) => Promise<boolean>;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

type Editing =
  | { kind: 'new' }
  | { kind: 'rename'; folder: Folder }
  | { kind: 'delete'; folder: Folder }
  | null;

/** Profile → Bookmarks folders (D-109): All, then each quran.com collection, then New folder. */
export function FolderBar({
  state,
  selected,
  total,
  copy,
  onSelect,
  onRetry,
  onCreate,
  onRename,
  onDelete,
}: FolderBarProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (state.status === 'off' || state.status === 'loading') return null;
  if (state.status === 'consent' || state.status === 'error') {
    return (
      <div className={styles.notice}>
        <Icon name="folder" size={16} />
        <span>{state.status === 'consent' ? copy.needsConsent : copy.loadFailed}</span>
        {state.status === 'consent' ? (
          <a className={styles.link} href={signInAgainHref()}>
            {copy.signInAgain}
          </a>
        ) : (
          <button type="button" className={styles.link} onClick={onRetry}>
            {copy.retry}
          </button>
        )}
      </div>
    );
  }

  const current = state.folders.find((folder) => folder.id === selected) ?? null;

  function start(next: Editing) {
    setFailed(false);
    setName(next?.kind === 'rename' ? next.folder.name : '');
    setEditing(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!editing || busy) return;
    if (editing.kind !== 'delete' && !trimmed) return;
    setBusy(true);
    const ok =
      editing.kind === 'new'
        ? await onCreate(trimmed)
        : editing.kind === 'rename'
          ? await onRename(editing.folder.id, trimmed)
          : await onDelete(editing.folder.id);
    setBusy(false);
    if (ok) setEditing(null);
    else setFailed(true);
  }

  return (
    <div className={styles.bar}>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of toggle chips, not a form's fieldset. */}
      <div className={styles.chips} role="group" aria-label={copy.barAria}>
        <button
          type="button"
          className={styles.chip}
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
        >
          {copy.all}
          <span className={styles.n}>{total}</span>
        </button>
        {state.folders.map((folder) => (
          <button
            key={folder.id}
            type="button"
            className={styles.chip}
            aria-pressed={selected === folder.id}
            onClick={() => onSelect(folder.id)}
          >
            <Icon name="folder" size={14} />
            {folder.name}
            <span className={styles.n}>{folder.count}</span>
          </button>
        ))}
        <button
          type="button"
          className={`${styles.chip} ${styles.add}`}
          onClick={() => start({ kind: 'new' })}
        >
          <Icon name="plus" size={14} />
          {copy.newFolder}
        </button>
      </div>

      {current && !editing ? (
        <div className={styles.manage}>
          <span className={styles.meta}>{folderCount(copy, current.count)}</span>
          <button
            type="button"
            className={styles.link}
            aria-label={fill(copy.renameAria, { name: current.name })}
            onClick={() => start({ kind: 'rename', folder: current })}
          >
            {copy.rename}
          </button>
          <button
            type="button"
            className={styles.link}
            onClick={() => start({ kind: 'delete', folder: current })}
          >
            {copy.delete}
          </button>
        </div>
      ) : null}

      {editing ? (
        <form className={styles.editor} onSubmit={submit}>
          {editing.kind === 'delete' ? (
            <p className={styles.confirm}>{fill(copy.deleteConfirm, { name: editing.folder.name })}</p>
          ) : (
            <input
              className={styles.input}
              value={name}
              maxLength={FOLDER_NAME_MAX}
              placeholder={copy.newPlaceholder}
              aria-label={copy.newPlaceholder}
              onChange={(event) => setName(event.target.value)}
              // biome-ignore lint/a11y/noAutofocus: the field opens because the reader asked for it.
              autoFocus
            />
          )}
          <button
            type="submit"
            className={styles.primary}
            disabled={busy || (editing.kind !== 'delete' && !name.trim())}
          >
            {editing.kind === 'new' ? copy.create : editing.kind === 'rename' ? copy.save : copy.delete}
          </button>
          <button type="button" className={styles.link} onClick={() => start(null)}>
            {copy.cancel}
          </button>
          {failed ? (
            <p role="alert" className={styles.failed}>
              {copy.saveFailed}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
