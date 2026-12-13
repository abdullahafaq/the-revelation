import { errorText } from '@/lib/recite/error-text';
import type { ReciteErrorKind } from '@/lib/recite/types';
import styles from './PausedActions.module.css';

interface PausedActionsProps {
  copy: Record<string, string>;
  /** Why the microphone didn't come back, if Continue was tried. */
  error: ReciteErrorKind | null;
  onContinue(): void;
  onStop(): void;
}

/** What a paused recitation says and offers, on the Recite screen and over the mushaf. */
export function PausedActions({ copy, error, onContinue, onStop }: PausedActionsProps) {
  return (
    <div className={styles.wrap}>
      <p className={styles.body} role={error ? 'alert' : undefined}>
        {error ? errorText(error, copy).body : copy.pausedBody}
      </p>
      <div className={styles.row}>
        <button type="button" className={styles.primary} onClick={onContinue}>
          {copy.pausedContinue}
        </button>
        <button type="button" className={styles.quiet} onClick={onStop}>
          {copy.capsuleStop}
        </button>
      </div>
    </div>
  );
}
