import { type ReactNode, ViewTransition } from 'react';

/**
 * A page's entry on a client navigation: the page you leave fades out and the new one fades in
 * and rises a few pixels (styles/view-transitions.css, D-106). It plays only when this boundary
 * mounts inside a navigation, so a first load, a hash jump or a tab change never animates.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
