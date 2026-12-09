'use client';

import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { useAccount } from '@/lib/account/AccountProvider';
import { createLocalStore } from './local-store.ts';
import { createQuranIdStore } from './quran-id-store.ts';
import type { ProgressStore } from './types.ts';

const ProgressContext = createContext<ProgressStore | null>(null);

export function useProgress(): ProgressStore {
  const store = useContext(ProgressContext);
  if (!store) throw new Error('useProgress must be used inside <ProgressProvider>');
  return store;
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
 * this device's when the session ends. A new store is a new value, so readers reload from it.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { status, account, expire } = useAccount();
  const [local] = useState<ProgressStore>(() => createLocalStore(browserStorage));
  const store = useMemo(
    () =>
      status === 'signed-in' && account !== null ? createQuranIdStore({ local, onExpired: expire }) : local,
    [status, account, local, expire],
  );
  return <ProgressContext.Provider value={store}>{children}</ProgressContext.Provider>;
}
