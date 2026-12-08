'use client';

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { createLocalStore } from './local-store.ts';
import type { ProgressStore } from './types.ts';

const ProgressContext = createContext<ProgressStore | null>(null);

export function useProgress(): ProgressStore {
  const store = useContext(ProgressContext);
  if (!store) throw new Error('useProgress must be used inside <ProgressProvider>');
  return store;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  // Server render and hydration get an in-memory store; the real one swaps in after mount so
  // nothing touches `window` before the client takes over.
  const [store, setStore] = useState<ProgressStore>(() => createLocalStore(null));

  useEffect(() => {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      // Blocked storage (private mode, cookies off) leaves the in-memory store in place.
    }
    if (storage) setStore(createLocalStore(storage));
  }, []);

  return <ProgressContext.Provider value={store}>{children}</ProgressContext.Provider>;
}
