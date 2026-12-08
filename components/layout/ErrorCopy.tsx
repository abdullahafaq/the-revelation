'use client';

import { createContext, type ReactNode, useContext } from 'react';

export interface ErrorCopyValue {
  title: string;
  body: string;
  retry: string;
}

const ErrorCopyContext = createContext<ErrorCopyValue | null>(null);

/**
 * Error boundaries are client components that receive no props from the server, so the layout
 * hands them their three strings here instead of shipping the whole copy file to the browser.
 */
export function ErrorCopyProvider({ value, children }: { value: ErrorCopyValue; children: ReactNode }) {
  return <ErrorCopyContext.Provider value={value}>{children}</ErrorCopyContext.Provider>;
}

export function useErrorCopy(): ErrorCopyValue {
  const value = useContext(ErrorCopyContext);
  if (!value) throw new Error('useErrorCopy needs an ErrorCopyProvider above it');
  return value;
}
