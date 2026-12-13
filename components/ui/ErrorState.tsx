import styles from './ErrorState.module.css';

interface ErrorStateProps {
  title: string;
  body: string;
  retryLabel?: string;
  onRetry?(): void;
  /** A quiet link under the button, for a page's own error. */
  report?: { href: string; label: string };
}

export function ErrorState({ title, body, retryLabel, onRetry, report }: ErrorStateProps) {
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
      {report ? (
        <a href={report.href} className={styles.report}>
          {report.label}
        </a>
      ) : null}
    </div>
  );
}
