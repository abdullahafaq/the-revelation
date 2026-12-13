'use client';

import { PageError } from '@/components/layout/PageError';

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageError error={error} onRetry={retry} />;
}
