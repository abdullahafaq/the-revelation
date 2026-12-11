'use client';

import { Button } from '@/components/ui/Button';
import { resetConsent } from '@/lib/consent/consent';

/** Privacy → Cookie settings: forget the analytics choice and show the banner again (D-128). */
export function CookieSettingsButton({ label }: { label: string }) {
  return (
    <Button variant="glass" size="sm" onClick={() => resetConsent(window.localStorage)}>
      {label}
    </Button>
  );
}
