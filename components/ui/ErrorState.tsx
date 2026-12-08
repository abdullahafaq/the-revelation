import styles from './ErrorState.module.css';

interface ErrorStateProps {
  title: string;
  body: string;
  retryLabel?: string;
  onRetry?(): void;
}

export function ErrorState({ title, body, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <div className={styles.card} role="alert">
      <span className={styles.rule} aria-hidden="true" />
      <p className={styles.title}>{title}</p>
      <p className={styles.body}>{body}</p>
      {onRetry && retryLabel ? (
        <button type="button" className={styles.retry} onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
