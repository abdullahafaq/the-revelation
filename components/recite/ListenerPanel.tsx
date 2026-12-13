'use client';

import type { ReactNode } from 'react';
import { errorText } from '@/lib/recite/error-text';
import { warmListenerCode } from '@/lib/recite/listener';
import type { RecitationSnapshot } from '@/lib/recite/recitation';
import { ListenerOrb, useLoadLabel } from './ListenerOrb';
import styles from './ListenerPanel.module.css';

interface ListenerPanelProps extends RecitationSnapshot {
  copy: Record<string, string>;
  level: number;
  startAria: string;
  /** Under the microphone before the first tap. */
  idle: ReactNode;
  /** Under the microphone while it listens. */
  listening: ReactNode;
  onStart(): void;
  onContinue(): void;
  onStop(): void;
  onDismiss(): void;
}

/**
 * The microphone and the words under it, for a painted hero. Idle, downloading, listening, paused and
 * failed all share one box of one size, so nothing on the page moves as they change.
 */
export function ListenerPanel({
  phase,
  error,
  copy,
  level,
  startAria,
  idle,
  listening,
  onStart,
  onContinue,
  onStop,
  onDismiss,
}: ListenerPanelProps) {
  const loadLabel = useLoadLabel(copy);
  const failure = error ? errorText(error, copy) : null;
  const orb = {
    idle: { state: 'idle', label: startAria, onClick: onStart },
    error: { state: 'idle', label: startAria, onClick: onStart },
    loading: { state: 'loading', label: copy.loadingProgressAria ?? '', onClick: onStop },
    listening: { state: 'listening', label: copy.stopMicAria ?? '', onClick: onStop },
    paused: { state: 'paused', label: copy.continueAria ?? '', onClick: onContinue },
  } as const;

  return (
    <div className={styles.panel}>
      <ListenerOrb copy={copy} level={level} onWarm={warmListenerCode} {...orb[phase]} />
      <div className={styles.words}>
        {phase === 'idle' ? idle : null}

        {phase === 'loading' ? (
          <>
            <p className={styles.lead} role="status">
              {loadLabel}
            </p>
            <div className={styles.row}>
              <button type="button" className={styles.quiet} onClick={onStop}>
                {copy.loadingCancel}
              </button>
            </div>
          </>
        ) : null}

        {phase === 'listening' ? listening : null}

        {phase === 'paused' ? (
          <>
            <p className={styles.lead}>{copy.pausedTitle}</p>
            <p className={styles.body} role={failure ? 'alert' : 'status'}>
              {failure ? failure.body : copy.pausedBody}
            </p>
            <div className={styles.row}>
              <button type="button" className={styles.primary} onClick={onContinue}>
                {copy.pausedContinue}
              </button>
              <button type="button" className={styles.quiet} onClick={onStop}>
                {copy.capsuleStop}
              </button>
            </div>
          </>
        ) : null}

        {phase === 'error' && failure ? (
          <div role="alert" className={styles.failure}>
            <p className={styles.lead}>{failure.title}</p>
            <p className={styles.body}>{failure.body}</p>
            <div className={styles.row}>
              {failure.retryable ? (
                <button type="button" className={styles.primary} onClick={onStart}>
                  {copy.errorRetry}
                </button>
              ) : null}
              <button type="button" className={styles.quiet} onClick={onDismiss}>
                {copy.errorDismiss}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
