'use client';

import { useSyncExternalStore } from 'react';

// The boards' narrow layout (W < 744), the same line as the tokens' `max-width: 743px` block.
const NARROW = '(max-width: 743px)';

function subscribe(listener: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** True below 744 px. False on the server and in the hydrating render, so both match the HTML. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}
