'use client';

import { useCallback, useEffect, useState } from 'react';
import { type Folder, FoldersNeedConsent, type QuranIdStore } from '@/lib/progress/quran-id-store';

export type FoldersState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'consent' }
  | { status: 'error' }
  | { status: 'ready'; folders: Folder[] };

export type FolderKeys =
  | { status: 'all' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; keys: string[] };

/**
 * The reader's quran.com folders for Profile → Bookmarks, and the verses of the one picked. Off
 * without Quran ID: folders live only on the account.
 */
export function useFolders(store: QuranIdStore | null) {
  const [state, setState] = useState<FoldersState>({ status: store ? 'loading' : 'off' });
  const [selected, setSelected] = useState<string | null>(null);
  const [keys, setKeys] = useState<FolderKeys>({ status: 'all' });
  const [tick, setTick] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tick` re-runs the load after a change.
  useEffect(() => {
    if (!store) {
      setState({ status: 'off' });
      return;
    }
    let current = true;
    store.getFolders().then(
      ({ folders }) => {
        if (!current) return;
        setState({ status: 'ready', folders });
        setSelected((id) => (id && folders.some((folder) => folder.id === id) ? id : null));
      },
      (error) => {
        if (current) setState({ status: error instanceof FoldersNeedConsent ? 'consent' : 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [store, tick]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tick` re-reads the folder after a change.
  useEffect(() => {
    if (!store || !selected) {
      setKeys({ status: 'all' });
      return;
    }
    let current = true;
    setKeys({ status: 'loading' });
    store.getFolderKeys(selected).then(
      (found) => {
        if (current) setKeys({ status: 'ready', keys: found });
      },
      () => {
        if (current) setKeys({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [store, selected, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  const create = useCallback(
    async (name: string): Promise<boolean> => {
      if (!store) return false;
      try {
        const folder = await store.createFolder(name);
        setSelected(folder.id);
        reload();
        return true;
      } catch {
        return false;
      }
    },
    [store, reload],
  );

  const rename = useCallback(
    async (id: string, name: string): Promise<boolean> => {
      if (!store) return false;
      try {
        await store.renameFolder(id, name);
        reload();
        return true;
      } catch {
        return false;
      }
    },
    [store, reload],
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      if (!store) return false;
      try {
        await store.deleteFolder(id);
        setSelected(null);
        reload();
        return true;
      } catch {
        return false;
      }
    },
    [store, reload],
  );

  return { state, selected, select: setSelected, keys, reload, create, rename, remove };
}
