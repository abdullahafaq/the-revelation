'use client';

import { useEffect } from 'react';
import {
  analyticsAllowed,
  CONSENT_EVENT,
  type ConsentEventDetail,
  currentTimeZone,
  readConsent,
} from '@/lib/consent/consent';
import { loadGoogleTag, stopGoogleTag } from '@/lib/security/google-tag';

/** Loads Google Tag Manager only once analytics is allowed on this device (D-080, D-128). */
export function GoogleTag({ id }: { id: string }) {
  useEffect(() => {
    const zone = currentTimeZone();
    const sync = () => {
      if (analyticsAllowed(readConsent(window.localStorage), zone)) loadGoogleTag(id);
    };
    const onChoice = (event: Event) => {
      const detail = (event as CustomEvent<ConsentEventDetail>).detail;
      if (detail === 'denied') stopGoogleTag();
      else sync();
    };
    // After the page is interactive, so analytics never delays the first paint.
    const idle = window.setTimeout(sync, 0);
    window.addEventListener(CONSENT_EVENT, onChoice);
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener(CONSENT_EVENT, onChoice);
    };
  }, [id]);
  return null;
}
