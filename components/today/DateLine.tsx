'use client';

import { useEffect, useState } from 'react';
import { fill } from '@/lib/text/template';
import { gregorianLabel, hijriParts } from '@/lib/today/dates';

interface DateLineProps {
  locale: string;
  line: string;
  hijri: string;
}

/** "Tuesday 8 December 2026 · 28 Jumada II 1448 AH": known only in the browser; empty in the cached HTML. */
export function DateLine({ locale, line, hijri }: DateLineProps) {
  const [text, setText] = useState('');
  useEffect(() => {
    const update = () => {
      const now = new Date();
      const gregorian = gregorianLabel(now, locale);
      const parts = hijriParts(now, locale);
      setText(parts ? fill(line, { gregorian, hijri: fill(hijri, { ...parts }) }) : gregorian);
    };
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [locale, line, hijri]);
  return <>{text}</>;
}
