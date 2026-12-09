'use client';

import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { stepTo } from '@/lib/feelings/step';
import type { FeelingCard, FeelingsCopy, FeelingView } from '@/lib/feelings/types';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { closeBy } from '@/lib/story/navigate';
import type { StoryClipControls } from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';
import { MODAL_OPEN } from '@/lib/ui/modal';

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
  // Back where the reader came from when that was one of our pages, as the story does; else the grid.
  const leave = useCallback(() => {
    const cameFromUs =
      closeBy({
        referrer: document.referrer,
        origin: window.location.origin,
        historyLength: window.history.length,
        documentUrl: performance.getEntriesByType('navigation')[0]?.name ?? '',
        pathname: window.location.pathname,
      }) === 'back';
    if (cameFromUs) router.back();
    else router.push(HIDDEN_PAGES.feelings);
  }, [router]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // A sheet or dialog over the page takes its own keys.
      if (isTyping(event.target) || document.querySelector(MODAL_OPEN)) return;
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
