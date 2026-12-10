'use client';

import { PageError } from '@/components/layout/PageError';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError onRetry={reset} />;
}
