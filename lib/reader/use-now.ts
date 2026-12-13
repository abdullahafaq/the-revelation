'use client';

import { useEffect, useState } from 'react';

const CHECK_MS = 5000;

/** The device's time to the minute. For client-only parts: the server's clock would not match. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow((was) => {
        const next = new Date();
        return next.getMinutes() === was.getMinutes() && next.getHours() === was.getHours() ? was : next;
      });
    }, CHECK_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
