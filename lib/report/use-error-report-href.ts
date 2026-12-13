'use client';

import { useSyncExternalStore } from 'react';
import { ERRORS } from '../content/errors.ts';
import { errorReportHref } from './report-href.ts';

const subscribe = () => () => {};

/**
 * The "Report this problem" link for the page the reader is on. It reads the browser's address, not
 * `usePathname`, which needs a router the site-wide error page may not have.
 */
export function useErrorReportHref(error: unknown): string {
  const address = useSyncExternalStore(
    subscribe,
    () => window.location.href,
    () => '',
  );
  return errorReportHref({ error, address, template: ERRORS.report });
}
