'use client';

import { ErrorState } from '@/components/ui/ErrorState';
import { useErrorCopy } from './ErrorCopy';
import styles from './PageError.module.css';

export function PageError({ onRetry }: { onRetry: () => void }) {
  const text = useErrorCopy();
  return (
    <div className={styles.page}>
      <ErrorState title={text.title} body={text.body} retryLabel={text.retry} onRetry={onRetry} />
    </div>
  );
}
