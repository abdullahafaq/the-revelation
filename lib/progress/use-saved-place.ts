'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { PROGRESS_KEYS } from './keys.ts';
import { parseSavedPlace, type SavedPlace } from './saved-place.ts';

// Read once per visit: a place saved in another tab must not move the nav under the reader.
const subscribe = () => () => {};

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(PROGRESS_KEYS.session);
  } catch {
    return null;
  }
}

/** The place saved on this device, or null; always null on the server and while hydrating. */
export function useSavedPlace(): SavedPlace | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parseSavedPlace(raw), [raw]);
}
