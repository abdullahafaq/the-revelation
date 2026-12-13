import { Icon } from '@/components/ui/Icon';
import type { AmbientCopy } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import styles from './AmbientPrompt.module.css';

interface AmbientPromptProps {
  t: AmbientCopy;
  ambient: Ambient;
}

/** Under the words when nothing will sound by itself: a plain Play, or what failed and Try again. */
export function AmbientPrompt({ t, ambient }: AmbientPromptProps) {
  if (!ambient.failed && !ambient.blocked) return null;
  return (
    <div className={styles.prompt}>
      {ambient.failed ? (
        <p className={styles.text} role="alert">
          {t.surah.playerError}
        </p>
      ) : null}
      <button type="button" className={styles.action} onClick={ambient.toggle}>
        {ambient.failed ? null : <Icon name="play" size={16} />}
        {ambient.failed ? t.common.tryAgain : t.surah.ambientPlay}
      </button>
    </div>
  );
}
