'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import {
  asksForConsent,
  CONSENT_EVENT,
  type ConsentEventDetail,
  currentTimeZone,
  readConsent,
  saveConsent,
} from '@/lib/consent/consent';
import styles from './ConsentBanner.module.css';

interface ConsentBannerProps {
  label: string;
  text: string;
  allow: string;
  decline: string;
  privacyLabel: string;
}

/** Asks visitors in Europe before Google Analytics loads (D-128). Hidden until mounted, so it never flashes. */
export function ConsentBanner({ label, text, allow, decline, privacyLabel }: ConsentBannerProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(asksForConsent(currentTimeZone()) && readConsent(window.localStorage) === null);
    const onChoice = (event: Event) => {
      setOpen((event as CustomEvent<ConsentEventDetail>).detail === 'reset');
    };
    window.addEventListener(CONSENT_EVENT, onChoice);
    return () => window.removeEventListener(CONSENT_EVENT, onChoice);
  }, []);

  if (!open) return null;
  return (
    <section className={styles.region} aria-label={label}>
      <div className={styles.card}>
        <p className={styles.text}>
          {text}{' '}
          <Link href="/privacy#privacy-analytics" className={styles.link}>
            {privacyLabel}
          </Link>
        </p>
        <div className={styles.actions}>
          <Button variant="glass" size="sm" onClick={() => saveConsent(window.localStorage, 'denied')}>
            {decline}
          </Button>
          <Button size="sm" onClick={() => saveConsent(window.localStorage, 'granted')}>
            {allow}
          </Button>
        </div>
      </div>
    </section>
  );
}
