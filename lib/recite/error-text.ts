import type { ReciteErrorKind } from './types.ts';

interface ErrorText {
  title: string;
  body: string;
  /** Whether trying again can help on this browser and page. */
  retryable: boolean;
}

const KEYS: Record<ReciteErrorKind, { name: string; retryable: boolean }> = {
  'mic-denied': { name: 'MicDenied', retryable: true },
  'mic-unavailable': { name: 'MicUnavailable', retryable: true },
  'insecure-context': { name: 'Insecure', retryable: false },
  'integrity-failed': { name: 'Integrity', retryable: true },
  'download-failed': { name: 'Download', retryable: true },
  unsupported: { name: 'Unsupported', retryable: false },
};

export function errorText(kind: ReciteErrorKind, copy: Record<string, string>): ErrorText {
  const { name, retryable } = KEYS[kind];
  return { title: copy[`error${name}Title`] ?? '', body: copy[`error${name}Body`] ?? '', retryable };
}
