'use client';

import { createContext, useContext } from 'react';
import type { PractiseTab } from '@/lib/recite/range';

interface PractiseContextValue {
  copy: Record<string, string>;
  tab: PractiseTab;
  onTab(tab: PractiseTab): void;
  /** While the listener gets ready and on the end page, a card lies on the painting in the title's place. */
  bare: boolean;
}

/** Joins the hero, which the server renders inside the painting, to the page around it. */
export const PractiseContext = createContext<PractiseContextValue | null>(null);

export function usePractise(): PractiseContextValue {
  const value = useContext(PractiseContext);
  if (!value) throw new Error('usePractise needs a PractiseContext');
  return value;
}
