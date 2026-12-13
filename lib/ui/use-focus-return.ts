'use client';

import { useEffect } from 'react';

/**
 * While mounted, remembers what had the focus; afterwards gives it back, unless something else has
 * taken it meanwhile (a press elsewhere).
 */
export function useFocusReturn(): void {
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected)
          opener.focus({ preventScroll: true });
      });
    };
  }, []);
}
