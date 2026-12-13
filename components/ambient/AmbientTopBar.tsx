import type { FocusEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { formatSleepRemaining } from '@/lib/reader/ambient';
import type { ReaderCopy } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { fill } from '@/lib/text/template';
import { AmbientClock } from './AmbientClock';
import styles from './AmbientTopBar.module.css';

interface AmbientTopBarProps {
  t: ReaderCopy['surah'];
  sleep: Ambient['sleep'];
  clock: boolean;
  hidden: boolean;
  onExit(): void;
  onFocus(event: FocusEvent<HTMLElement>): void;
  onBlur(event: FocusEvent<HTMLElement>): void;
}

/** Exit, always first in reach, with the sleep timer's time left and the clock across from it. */
export function AmbientTopBar({ t, sleep, clock, hidden, onExit, onFocus, onBlur }: AmbientTopBarProps) {
  const left =
    sleep.option === 'surah'
      ? t.ambientSleepSurah
      : sleep.leftMs > 0
        ? fill(t.ambientSleepRemaining, { time: formatSleepRemaining(sleep.leftMs) })
        : t.ambientSleepFinishing;
  return (
    <div className={styles.bar} data-hidden={hidden || undefined}>
      <button
        type="button"
        className={styles.exit}
        onClick={onExit}
        onFocus={onFocus}
        onBlur={onBlur}
        aria-label={t.ambientExitAria}
      >
        <Icon name="close" size={16} />
        <span>{t.ambientExit}</span>
      </button>
      <div className={styles.side}>
        {sleep.running ? <span className={styles.sleep}>{left}</span> : null}
        {clock ? <AmbientClock /> : null}
      </div>
    </div>
  );
}
