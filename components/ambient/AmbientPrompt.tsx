import { Icon } from '@/components/ui/Icon';
import type { AmbientCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientPrompt.module.css';

interface AmbientPromptProps {
  t: AmbientCopy;
  /** What went wrong, or null when it only waits for a tap. */
  problem: string | null;
  onPlay(): void;
  onRetry(): void;
  /** The next surah, offered beside Try again; null after the last one. */
  nextName: string | null;
  onNext(): void;
}

/** Under the words when nothing will sound by itself: a plain Play, or what failed and the ways on. */
export function AmbientPrompt({ t, problem, onPlay, onRetry, nextName, onNext }: AmbientPromptProps) {
  if (problem === null)
    return (
      <div className={styles.prompt}>
        <button type="button" className={styles.action} onClick={onPlay}>
          <Icon name="play" size={16} />
          {t.surah.ambientPlay}
        </button>
      </div>
    );
  return (
    <div className={styles.prompt}>
      <p className={styles.text} role="alert">
        {problem}
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.action} onClick={onRetry}>
          {t.common.tryAgain}
        </button>
        {nextName ? (
          <button type="button" className={`${styles.action} ${styles.quiet}`} onClick={onNext}>
            {fill(t.surah.ambientPlayNext, { surah: nextName })}
          </button>
        ) : null}
      </div>
    </div>
  );
}
