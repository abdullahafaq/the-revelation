'use client';

import { createContext, useContext } from 'react';
import type { RecitationSnapshot } from '@/lib/recite/recitation';

interface PractiseContextValue extends RecitationSnapshot {
  copy: Record<string, string>;
  level: number;
  /** After a practice: the line and the title that say how it went. */
  result: { kicker: string; title: string } | null;
  /** The last passage on this device, for Continue. */
  last: { label: string; start(): void } | null;
  start(): void;
  resume(): void;
  stop(): void;
  dismiss(): void;
}

/** Joins the hero, which the server renders inside the painting, to the practice around it. */
export const PractiseContext = createContext<PractiseContextValue | null>(null);

export function usePractise(): PractiseContextValue {
  const value = useContext(PractiseContext);
  if (!value) throw new Error('usePractise needs a PractiseContext');
  return value;
}
