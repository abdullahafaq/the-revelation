import type { ReactNode } from 'react';
import { PageTransition } from '@/components/layout/PageTransition';

// A template remounts for each page below it, so every navigation here plays the page entry (D-106).
export default function Template({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
