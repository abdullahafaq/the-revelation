'use client';

import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { stepTo } from '@/lib/feelings/step';
import type { FeelingCard, FeelingsCopy, FeelingView } from '@/lib/feelings/types';
import type { StoryClipControls } from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';

const OVERVIEW_HREF = '/feelings';

interface Session {
  cards: readonly FeelingCard[];
  /** 0-based; the step is client state only, never in the URL, so every visitor gets the same cached page. */
  index: number;
  clip: StoryClipControls;
  t: FeelingsCopy;
  move(delta: 1 | -1): void;
  leave(): void;
}

const SessionContext = createContext<Session | null>(null);

export function useFeelingSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useFeelingSession needs a <FeelingSession> above it');
  return session;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

interface FeelingSessionProps {
  view: FeelingView;
  t: FeelingsCopy;
  reciterId: number;
  children: ReactNode;
}

/** Which of a feeling's four cards is showing, its recitation, and the keys that move between them. */
export function FeelingSession({ view, t, reciterId, children }: FeelingSessionProps) {
  const router = useRouter();
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const cards = useMemo(() => [...view.steps, view.dua], [view]);
  const clip = useAyahClip({ reciterId, onError: () => toast({ message: t.surah.playerError }) });
  const { stop } = clip;

  const move = useCallback(
    (delta: 1 | -1) => {
      const to = stepTo(index, delta, cards.length);
      if (to === null) return;
      // A recitation belongs to the card it was started on.
      stop();
      setIndex(to);
    },
    [index, cards.length, stop],
  );
  const leave = useCallback(() => router.push(OVERVIEW_HREF), [router]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTyping(event.target)) return;
      if (event.key === 'ArrowRight') move(1);
      else if (event.key === 'ArrowLeft') move(-1);
      else if (event.key === 'Escape') leave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, leave]);

  const session = useMemo(
    () => ({ cards, index, clip, t, move, leave }),
    [cards, index, clip, t, move, leave],
  );
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
