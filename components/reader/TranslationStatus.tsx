import type { ChosenTranslationStatus } from '@/lib/reader/use-chosen-translation';
import styles from './TranslationStatus.module.css';

interface TranslationStatusProps {
  status: ChosenTranslationStatus;
  loadingText: string;
  errorText: string;
  retryLabel: string;
  onRetry(): void;
}

/**
 * A quiet line above the ayahs while a chosen translation loads or after it failed; the default
 * text stays on the page meanwhile (D-086). The failure looks like the reader's other quiet errors.
 */
export function TranslationStatus({
  status,
  loadingText,
  errorText,
  retryLabel,
  onRetry,
}: TranslationStatusProps) {
  if (status === 'loading') {
    return (
      <p className={styles.loading} role="status">
        <span className={styles.dot} aria-hidden="true" />
        {loadingText}
      </p>
    );
  }
  if (status !== 'error') return null;
  return (
    <div className={styles.error} role="alert">
      <span className={styles.rule} aria-hidden="true" />
      <p className={styles.text}>{errorText}</p>
      <button type="button" className={styles.retry} onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}
