'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useToast } from '@/components/ui/Toast';
import { duaFromHash } from '@/lib/duas/hash';
import { DUAS_PENDING_ATTRIBUTE } from '@/lib/duas/prepaint-script';
import type { DuasCopy, DuasData, DuasViewName } from '@/lib/duas/types';
import { type SavedKeys, useSavedKeys } from '@/lib/duas/use-saved-keys';
import type { StoryClipControls } from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';

interface Session {
  data: DuasData;
  t: DuasCopy;
  view: DuasViewName;
  setView(view: DuasViewName): void;
  /** The dua whose card is open: from the fragment, so the browser's Back and a pasted link both work. */
  openId: string | null;
  /** Called as a card is followed, so "All duas" can return the list to where it was. */
  rememberScroll(): void;
  clip: StoryClipControls;
  saved: SavedKeys;
  /** The list's scroll position when a card was followed; read by the page when the list returns. */
  listScroll: { current: number };
}

const SessionContext = createContext<Session | null>(null);

export function useDuasSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useDuasSession needs a <DuasSession> above it');
  return session;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  // A step through history between entries made with pushState isn't always a hashchange.
  window.addEventListener('popstate', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
  };
}
const subscribeNever = () => () => {};
const currentHash = () => window.location.hash;
// The server never sees a fragment, so every cached page starts on the list.
const serverHash = () => '';

interface DuasSessionProps {
  data: DuasData;
  t: DuasCopy;
  reciterId: number;
  children: ReactNode;
}

/** Which view the list shows, which dua is open, the recitation, and the reader's saved duas. */
export function DuasSession({ data, t, reciterId, children }: DuasSessionProps) {
  const toast = useToast();
  const [view, setView] = useState<DuasViewName>('prophets');
  const hash = useSyncExternalStore(subscribe, currentHash, serverHash);
  const ids = useMemo(() => new Set(Object.keys(data.duas)), [data.duas]);
  const openId = duaFromHash(hash, ids);
  const listScroll = useRef(0);
  const clip = useAyahClip({ reciterId, onError: () => toast({ message: t.surah.playerError }) });
  const { stop } = clip;
  const saved = useSavedKeys(openId !== null);

  // Until hydrated, the fragment is not read (the server's snapshot is empty), so the list the cached HTML
  // holds may still be showing; the page stays hidden until the dua is, then shows.
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  // Only once this render has the dua the address names, so a render that still shows the list never unhides it.
  useEffect(() => {
    if (hydrated && duaFromHash(window.location.hash, ids) === openId) {
      document.documentElement.removeAttribute(DUAS_PENDING_ATTRIBUTE);
    }
  }, [hydrated, ids, openId]);

  // A recitation belongs to the dua it was started on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the open dua changes.
  useEffect(() => stop(), [openId, stop]);

  const rememberScroll = useCallback(() => {
    listScroll.current = window.scrollY;
  }, []);

  const session = useMemo<Session>(
    () => ({ data, t, view, setView, openId, rememberScroll, clip, saved, listScroll }),
    [data, t, view, openId, rememberScroll, clip, saved],
  );
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
