'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { useAccount } from '../account/AccountProvider.tsx';
import { ACCOUNT_SEEN_KEY } from '../account/seen.ts';
import { PROGRESS_KEYS } from './keys.ts';
import { parseSavedPlace, type SavedPlace } from './saved-place.ts';

const subscribe = () => () => {};

/** Nothing for a device last seen signed in: its reader's place is in Quran ID, so this one is old. */
function readRaw(): string | null {
  try {
    if (window.localStorage.getItem(ACCOUNT_SEEN_KEY) === 'in') return null;
    return window.localStorage.getItem(PROGRESS_KEYS.session);
  } catch {
    return null;
  }
}

/**
 * Reads once per visit: neither a place saved in another tab nor `/api/auth/me` finding the session
 * expired (which clears the signed-in flag) may change the nav under the reader.
 */
function createReader(): () => string | null {
  let first: { raw: string | null } | undefined;
  return () => {
    first ??= { raw: readRaw() };
    return first.raw;
  };
}

/** A signed-out reader's place on this device, or null; always null on the server and while hydrating. */
export function useSavedPlace(): SavedPlace | null {
  const { status } = useAccount();
  const [read] = useState(createReader);
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const place = useMemo(() => parseSavedPlace(raw), [raw]);
  return status === 'signed-in' ? null : place;
}
