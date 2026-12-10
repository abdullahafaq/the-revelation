'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { useAccount } from '@/lib/account/AccountProvider';
import { createLocalStore, forgetDevice } from './local-store.ts';
import { createQuranIdStore, type QuranIdStore } from './quran-id-store.ts';
import type { ProgressStore } from './types.ts';

interface Stores {
  /** What the pages read and write: Quran ID's store when signed in, else this device's. */
  current: ProgressStore;
  /** This device's store, even while signed in: the sync check compares it with the account. */
  local: ProgressStore;
  /** The signed-in store itself (null when signed out), so sync writes join its one queue. */
  quranId: QuranIdStore | null;
  /** Clears this device's progress and swaps in a new device store, so every reader reloads. */
  forget(): void;
}

const ProgressContext = createContext<Stores | null>(null);

function useStores(): Stores {
  const stores = useContext(ProgressContext);
  if (!stores) throw new Error('useProgress must be used inside <ProgressProvider>');
  return stores;
}

export function useProgress(): ProgressStore {
  return useStores().current;
}

/**
 * Both stores: the sync check compares them, and the reader tells them apart so a bookmark tapped
 * on this device while the account loads follows the reader to it.
 */
export function useSyncStores(): Pick<Stores, 'local' | 'quranId'> {
  return useStores();
}

/** Profile's "Delete this device's data". */
export function useForgetDevice(): () => void {
  return useStores().forget;
}

// Looked up on every call, never during render: children's mount effects run before any effect of
// the provider's, so they must already reach localStorage, and hydration must not touch it.
function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * This device's store until `/api/auth/me` says who is signed in, then the Quran ID one; back to
 * this device's when the session ends. A new store is a new value, so readers reload from it: that
 * is also how deleting this device's data reaches every page, and the old store's memory with it.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { status, account, expire } = useAccount();
  const [local, setLocal] = useState<ProgressStore>(() => createLocalStore(browserStorage));
  const forget = useCallback(() => setLocal(forgetDevice(browserStorage)), []);
  const quranId = useMemo(
    () =>
      status === 'signed-in' && account !== null ? createQuranIdStore({ local, onExpired: expire }) : null,
    [status, account, local, expire],
  );
  const stores = useMemo<Stores>(
    () => ({ current: quranId ?? local, local, quranId, forget }),
    [quranId, local, forget],
  );
  return <ProgressContext.Provider value={stores}>{children}</ProgressContext.Provider>;
}
