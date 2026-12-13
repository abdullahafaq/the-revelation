'use client';

import { ErrorState } from '@/components/ui/ErrorState';
import { ERRORS } from '@/lib/content/errors';
import { useErrorReportHref } from '@/lib/report/use-error-report-href';
import { useErrorCopy } from './ErrorCopy';
import styles from './PageError.module.css';

export function PageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const text = useErrorCopy();
  const href = useErrorReportHref(error);
  return (
    <div className={styles.page}>
      <ErrorState
        title={text.title}
        body={text.body}
        retryLabel={text.retry}
        onRetry={onRetry}
        report={{ href, label: ERRORS.report.label }}
      />
    </div>
  );
}
