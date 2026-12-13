'use client';

import { createContext, useContext } from 'react';
import type { RecitationSnapshot } from '@/lib/recite/recitation';

interface ReciteContextValue extends RecitationSnapshot {
  copy: Record<string, string>;
  level: number;
  /** No verse yet after 20 seconds, or the listener lost the thread. */
  slow: boolean;
  /** Where the words heard so far appear, when they appear in more than one place. */
  places: readonly { key: string; name: string; ayah: number; choose(): void }[];
  start(): void;
  resume(): void;
  stop(): void;
  reset(): void;
}

/** Joins the hero, which the server renders inside the painting, to the recitation around it. */
export const ReciteContext = createContext<ReciteContextValue | null>(null);

export function useRecite(): ReciteContextValue {
  const value = useContext(ReciteContext);
  if (!value) throw new Error('useRecite needs a ReciteContext');
  return value;
}
