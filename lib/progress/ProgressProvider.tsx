'use client';

import { createContext, type ReactNode, useContext, useState } from 'react';
import { createLocalStore } from './local-store.ts';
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

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState<ProgressStore>(() => createLocalStore(browserStorage));
  return <ProgressContext.Provider value={store}>{children}</ProgressContext.Provider>;
}
