'use client';

import { useSyncExternalStore } from 'react';
import { useAccount } from '@/lib/account/AccountProvider';
import { hasBeenWelcomed } from './welcomed.ts';

const WELCOME_PATH = '/welcome';

function subscribe(onChange: () => void): () => void {
  // Another tab finishing /welcome counts here too.
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function readWelcomed(): boolean {
  try {
    return hasBeenWelcomed(window.localStorage);
  } catch {
    return true;
  }
}

// The server, bots and the first paint keep the usual link: only a device known to be new is sent to /welcome.
const serverWelcomed = () => true;

/**
 * The landing page's way into the app (D-103): `href` as it is, or /welcome for a device that has
 * never been welcomed, swapped in after hydration. Only the target changes, so nothing moves.
 */
export function useWelcomeHref(href: string): string {
  const { status } = useAccount();
  const welcomed = useSyncExternalStore(subscribe, readWelcomed, serverWelcomed);
  return welcomed || status === 'signed-in' ? href : WELCOME_PATH;
}
